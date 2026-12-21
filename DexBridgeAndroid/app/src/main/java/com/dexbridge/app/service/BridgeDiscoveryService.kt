package com.dexbridge.app.service

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.dexbridge.app.data.BridgeMode
import com.dexbridge.app.data.DefaultAction
import com.dexbridge.app.data.DexBridgeStore
import com.dexbridge.app.data.DiscoveredMac
import com.dexbridge.app.data.SessionStatus
import com.dexbridge.app.network.BridgeClient
import com.dexbridge.app.network.BridgeResult
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeoutOrNull
import java.net.Inet4Address
import java.net.InetAddress
import java.util.concurrent.ConcurrentHashMap
import kotlin.coroutines.resume

/**
 * Foreground service that watches for the Mac's `_dexbridge._tcp` Bonjour service whenever Wi-Fi is up,
 * and posts a (debounced) DeX / Mirror prompt when it appears.
 */
class BridgeDiscoveryService : Service() {

    companion object {
        private const val TAG = "DexBridgeDiscovery"
        private const val MULTICAST_TAG = "DexBridgeNSD"
        private const val ACTION_REFRESH = "com.dexbridge.app.action.REFRESH"
        private const val PROMPT_COOLDOWN_MS = 10 * 60 * 1000L
        private const val HEALTH_INTERVAL_MS = 30_000L
        private const val RESOLVE_TIMEOUT_MS = 10_000L
        private const val MAX_MISSED_PINGS = 2

        fun start(context: Context) {
            ContextCompat.startForegroundService(context, Intent(context, BridgeDiscoveryService::class.java))
        }

        /** Asks the running service to re-run health checks immediately (e.g. when the UI resumes). */
        fun refresh(context: Context) {
            ContextCompat.startForegroundService(
                context,
                Intent(context, BridgeDiscoveryService::class.java).setAction(ACTION_REFRESH),
            )
        }
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val resolveMutex = Mutex()

    /** `<macServiceName>:<networkHandle>` → last prompt time. */
    private val promptHistory = ConcurrentHashMap<String, Long>()

    private lateinit var connectivity: ConnectivityManager
    private lateinit var nsd: NsdManager
    private lateinit var wifi: WifiManager

    private var multicastLock: WifiManager.MulticastLock? = null
    private var discoveryListener: NsdManager.DiscoveryListener? = null
    private var wifiNetwork: Network? = null
    private var healthJob: Job? = null
    private var missedPings = 0

    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            scope.launch { onWifiAvailable(network) }
        }

        override fun onLost(network: Network) {
            scope.launch { onWifiLost(network) }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        DexBridgeStore.init(this)
        BridgeNotifications.ensureChannels(this)
        ServiceCompat.startForeground(
            this,
            BridgeNotifications.ID_SERVICE,
            BridgeNotifications.serviceNotification(this, "Watching for your Mac on Wi-Fi"),
            ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE,
        )

        connectivity = getSystemService(ConnectivityManager::class.java)
        nsd = getSystemService(NsdManager::class.java)
        wifi = applicationContext.getSystemService(WifiManager::class.java)

        val request = NetworkRequest.Builder()
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .build()
        connectivity.registerNetworkCallback(request, networkCallback)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_REFRESH) {
            scope.launch { runHealthCheck() }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        runCatching { connectivity.unregisterNetworkCallback(networkCallback) }
        stopDiscovery()
        releaseMulticastLock()
        scope.cancel()
        DexBridgeStore.updateState { it.copy(scanning = false) }
        super.onDestroy()
    }

    // region Wi-Fi lifecycle

    private fun onWifiAvailable(network: Network) {
        if (wifiNetwork == network) return
        if (wifiNetwork != null) onWifiLost(wifiNetwork!!)

        wifiNetwork = network
        missedPings = 0
        DexBridgeStore.updateState { it.copy(wifiConnected = true, scanning = true, mac = null) }
        acquireMulticastLock()
        startDiscovery(network)
        healthJob = scope.launch {
            while (isActive) {
                runHealthCheck()
                delay(HEALTH_INTERVAL_MS)
            }
        }
    }

    private fun onWifiLost(network: Network) {
        if (wifiNetwork != network) return
        wifiNetwork = null
        healthJob?.cancel()
        healthJob = null
        stopDiscovery()
        releaseMulticastLock()
        val handle = network.networkHandle
        promptHistory.keys.removeAll { it.endsWith(":$handle") }
        BridgeNotifications.cancelPrompt(this)
        DexBridgeStore.updateState {
            it.copy(wifiConnected = false, scanning = false, mac = null, adbReachable = null, session = SessionStatus.Idle)
        }
    }

    // endregion

    // region NSD

    private fun startDiscovery(network: Network) {
        stopDiscovery()
        val listener = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(serviceType: String) {
                Log.d(TAG, "Discovery started")
            }

            override fun onDiscoveryStopped(serviceType: String) {
                Log.d(TAG, "Discovery stopped")
            }

            override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
                Log.w(TAG, "Start discovery failed: $errorCode")
                val failed = this
                scope.launch {
                    if (discoveryListener === failed) discoveryListener = null
                    DexBridgeStore.updateState { it.copy(scanning = false) }
                }
            }

            override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) {
                Log.w(TAG, "Stop discovery failed: $errorCode")
            }

            override fun onServiceFound(info: NsdServiceInfo) {
                if (!info.serviceType.contains("_dexbridge._tcp")) return
                scope.launch { resolveAndHandle(info, network) }
            }

            override fun onServiceLost(info: NsdServiceInfo) {
                scope.launch { markMacLost(info.serviceName) }
            }
        }
        discoveryListener = listener
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                nsd.discoverServices(
                    BridgeClient.SERVICE_TYPE,
                    NsdManager.PROTOCOL_DNS_SD,
                    network,
                    ContextCompat.getMainExecutor(this),
                    listener,
                )
            } else {
                nsd.discoverServices(BridgeClient.SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, listener)
            }
        } catch (e: IllegalArgumentException) {
            Log.w(TAG, "discoverServices rejected", e)
            discoveryListener = null
        }
    }

    private fun stopDiscovery() {
        val listener = discoveryListener ?: return
        discoveryListener = null
        runCatching { nsd.stopServiceDiscovery(listener) }
    }

    /** `resolveService` fails with FAILURE_ALREADY_ACTIVE if two resolves overlap, so they're serialized. */
    private suspend fun resolveAndHandle(info: NsdServiceInfo, network: Network) {
        val resolved = resolveMutex.withLock {
            withTimeoutOrNull(RESOLVE_TIMEOUT_MS) { resolve(info) }
        } ?: return
        if (wifiNetwork != network) return

        val address = preferredAddress(resolved) ?: return
        val mac = DiscoveredMac(
            serviceName = resolved.serviceName,
            host = address.hostAddress ?: return,
            port = resolved.port,
            networkHandle = network.networkHandle,
        )
        missedPings = 0
        DexBridgeStore.updateState { it.copy(mac = mac, scanning = false) }
        // Discovery has what it needs; stop holding the multicast lock to save battery.
        releaseMulticastLock()

        updateLatency(mac.serviceName, BridgeClient.measureLatency(mac.host, mac.port, network))
        maybePrompt(mac)
    }

    @Suppress("DEPRECATION")
    private suspend fun resolve(info: NsdServiceInfo): NsdServiceInfo? =
        suspendCancellableCoroutine { cont ->
            nsd.resolveService(info, object : NsdManager.ResolveListener {
                override fun onResolveFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
                    Log.w(TAG, "Resolve failed: $errorCode")
                    if (cont.isActive) cont.resume(null)
                }

                override fun onServiceResolved(serviceInfo: NsdServiceInfo) {
                    if (cont.isActive) cont.resume(serviceInfo)
                }
            })
        }

    @Suppress("DEPRECATION")
    private fun preferredAddress(info: NsdServiceInfo): InetAddress? {
        val addresses = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            info.hostAddresses
        } else {
            listOfNotNull(info.host)
        }
        return addresses.firstOrNull { it is Inet4Address } ?: addresses.firstOrNull()
    }

    private fun markMacLost(serviceName: String) {
        val current = DexBridgeStore.state.value.mac ?: return
        if (current.serviceName != serviceName) return
        DexBridgeStore.updateState { it.copy(mac = null, scanning = wifiNetwork != null) }
        BridgeNotifications.cancelPrompt(this)
        if (wifiNetwork != null) acquireMulticastLock()
    }

    // endregion

    // region Prompting

    private fun maybePrompt(mac: DiscoveredMac) {
        val settings = DexBridgeStore.settings.value
        if (!settings.autoPrompt) return

        val key = "${mac.serviceName}:${mac.networkHandle}"
        val now = System.currentTimeMillis()
        val last = promptHistory[key]
        if (last != null && now - last < PROMPT_COOLDOWN_MS) return
        promptHistory[key] = now

        when (settings.defaultAction) {
            DefaultAction.ASK -> BridgeNotifications.showPrompt(this, mac)
            DefaultAction.AUTO_DEX -> autoConnect(mac, BridgeMode.DEX)
            DefaultAction.AUTO_MIRROR -> autoConnect(mac, BridgeMode.MIRROR)
        }
    }

    private fun autoConnect(mac: DiscoveredMac, mode: BridgeMode) {
        scope.launch {
            BridgeNotifications.showConnecting(this@BridgeDiscoveryService, mac, mode)
            DexBridgeStore.updateState { it.copy(session = SessionStatus.Connecting(mode)) }
            val result = BridgeClient.requestSession(this@BridgeDiscoveryService, mac, mode)
            BridgeNotifications.showResult(this@BridgeDiscoveryService, mac, mode, result)
            DexBridgeStore.updateState { it.copy(session = result.toSessionStatus(mode)) }
        }
    }

    // endregion

    // region Health

    private suspend fun runHealthCheck() {
        val network = wifiNetwork ?: return
        val phoneIp = BridgeClient.localWifiIpv4(this, network)
        val adbOpen = phoneIp != null && BridgeClient.isPortOpen(phoneIp, BridgeClient.ADB_PORT, timeoutMs = 800)
        DexBridgeStore.updateState { it.copy(adbReachable = adbOpen) }

        val mac = DexBridgeStore.state.value.mac ?: return
        val latency = BridgeClient.measureLatency(mac.host, mac.port, network)
        if (latency == null) {
            missedPings++
            if (missedPings >= MAX_MISSED_PINGS) markMacLost(mac.serviceName)
        } else {
            missedPings = 0
            updateLatency(mac.serviceName, latency)
        }
    }

    private fun updateLatency(serviceName: String, latencyMs: Long?) {
        DexBridgeStore.updateState { s ->
            val mac = s.mac?.takeIf { it.serviceName == serviceName } ?: return@updateState s
            s.copy(mac = mac.copy(latencyMs = latencyMs))
        }
    }

    // endregion

    // region Multicast lock

    private fun acquireMulticastLock() {
        val lock = multicastLock ?: wifi.createMulticastLock(MULTICAST_TAG).apply { setReferenceCounted(true) }
        multicastLock = lock
        if (!lock.isHeld) lock.acquire()
    }

    private fun releaseMulticastLock() {
        multicastLock?.let { if (it.isHeld) it.release() }
    }

    // endregion
}

fun BridgeResult.toSessionStatus(mode: BridgeMode): SessionStatus = when (this) {
    is BridgeResult.Accepted -> SessionStatus.Connected(mode, message)
    is BridgeResult.Busy -> SessionStatus.Failed(message)
    is BridgeResult.Error -> SessionStatus.Failed(cause)
}
