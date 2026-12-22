package com.dexbridge.app.network

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build
import android.provider.Settings
import com.dexbridge.app.data.BridgeMode
import com.dexbridge.app.data.DexBridgeStore
import com.dexbridge.app.data.DiscoveredMac
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket

sealed interface BridgeResult {
    data class Accepted(val message: String) : BridgeResult
    data class Busy(val message: String) : BridgeResult
    data class Error(val cause: String) : BridgeResult
}

/** Local-LAN signaling client for the Mac's `_dexbridge._tcp` server. No other endpoints are ever contacted. */
object BridgeClient {
    const val SERVICE_TYPE = "_dexbridge._tcp."
    const val PROTOCOL_VERSION = 1
    const val ADB_PORT = 5555

    private const val CONNECT_TIMEOUT_MS = 4_000
    private const val SO_TIMEOUT_MS = 5_000
    private const val MAX_ACK_BYTES = 4_096

    /** The Wi-Fi network even when cellular is the default (e.g. Wi-Fi without internet access). */
    @Suppress("DEPRECATION")
    fun wifiNetwork(context: Context): Network? {
        val cm = context.getSystemService(ConnectivityManager::class.java) ?: return null
        fun isWifi(n: Network) = cm.getNetworkCapabilities(n)?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true
        cm.activeNetwork?.takeIf(::isWifi)?.let { return it }
        return cm.allNetworks.firstOrNull(::isWifi)
    }

    fun localWifiIpv4(context: Context, network: Network? = wifiNetwork(context)): Inet4Address? {
        val cm = context.getSystemService(ConnectivityManager::class.java) ?: return null
        val props = network?.let(cm::getLinkProperties) ?: return null
        return props.linkAddresses
            .map { it.address }
            .filterIsInstance<Inet4Address>()
            .firstOrNull { !it.isLoopbackAddress && !it.isLinkLocalAddress }
    }

    fun deviceName(context: Context): String =
        Settings.Global.getString(context.contentResolver, Settings.Global.DEVICE_NAME)
            ?.takeIf { it.isNotBlank() }
            // Samsung's Build.MODEL is a code like "SM-S921B", which isn't a useful display name.
            ?: if (Build.MANUFACTURER.equals("samsung", ignoreCase = true)) "Samsung phone" else Build.MODEL

    /** Builds the connect request from current settings and sends it to [mac]. */
    suspend fun requestSession(context: Context, mac: DiscoveredMac, mode: BridgeMode): BridgeResult {
        DexBridgeStore.init(context)
        val network = wifiNetwork(context)
            ?: return BridgeResult.Error("Not connected to Wi-Fi")
        val phoneIp = localWifiIpv4(context, network)
            ?: return BridgeResult.Error("No IPv4 address on Wi-Fi")

        if (!isPortOpen(phoneIp, ADB_PORT, timeoutMs = 800)) {
            return BridgeResult.Error("Wireless debugging isn't listening on port $ADB_PORT. Run 'adb tcpip $ADB_PORT' once over USB.")
        }

        val payload = JSONObject()
            .put("version", PROTOCOL_VERSION)
            .put("type", "connect")
            .put("mode", mode.wire)
            .put("ip", phoneIp.hostAddress)
            .put("port", ADB_PORT)
            .put("deviceName", deviceName(context))
            .put("preset", DexBridgeStore.settings.value.preset.wire)
        return send(mac.host, mac.port, payload, network)
    }

    suspend fun send(host: String, port: Int, payload: JSONObject, network: Network?): BridgeResult =
        withContext(Dispatchers.IO) {
            try {
                openSocket(network).use { socket ->
                    socket.connect(InetSocketAddress(host, port), CONNECT_TIMEOUT_MS)
                    socket.soTimeout = SO_TIMEOUT_MS
                    socket.getOutputStream().apply {
                        write((payload.toString() + "\n").toByteArray(Charsets.UTF_8))
                        flush()
                    }
                    parseAck(readLine(socket.getInputStream()))
                }
            } catch (e: IOException) {
                BridgeResult.Error(e.message ?: "Connection failed")
            }
        }

    /** TCP handshake round-trip to the Mac's listener, in milliseconds, or `null` if unreachable. */
    suspend fun measureLatency(host: String, port: Int, network: Network?): Long? =
        withContext(Dispatchers.IO) {
            runCatching {
                openSocket(network).use { socket ->
                    val start = System.nanoTime()
                    socket.connect(InetSocketAddress(host, port), CONNECT_TIMEOUT_MS)
                    (System.nanoTime() - start) / 1_000_000
                }
            }.getOrNull()
        }

    suspend fun isPortOpen(address: InetAddress, port: Int, timeoutMs: Int, network: Network? = null): Boolean =
        withContext(Dispatchers.IO) {
            runCatching {
                openSocket(network).use { it.connect(InetSocketAddress(address, port), timeoutMs) }
                true
            }.getOrDefault(false)
        }

    private fun openSocket(network: Network?): Socket =
        network?.socketFactory?.createSocket() ?: Socket()

    private fun readLine(input: InputStream): String {
        val buffer = ByteArrayOutputStream()
        while (buffer.size() < MAX_ACK_BYTES) {
            val b = input.read()
            if (b == -1 || b == '\n'.code) break
            buffer.write(b)
        }
        return buffer.toString(Charsets.UTF_8.name()).trim()
    }

    private fun parseAck(line: String): BridgeResult {
        if (line.isEmpty()) return BridgeResult.Error("Mac closed the connection without replying")
        return try {
            val ack = JSONObject(line)
            if (ack.optInt("version") != PROTOCOL_VERSION || ack.optString("type") != "ack") {
                return BridgeResult.Error("Unexpected reply from Mac")
            }
            val message = ack.optString("message")
            when (ack.optString("status")) {
                "accepted" -> BridgeResult.Accepted(message)
                "busy" -> BridgeResult.Busy(message)
                else -> BridgeResult.Error(message.ifBlank { "Mac rejected the request" })
            }
        } catch (e: JSONException) {
            BridgeResult.Error("Malformed reply from Mac")
        }
    }
}
