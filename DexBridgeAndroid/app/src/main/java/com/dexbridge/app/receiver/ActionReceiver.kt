package com.dexbridge.app.receiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.dexbridge.app.data.BridgeMode
import com.dexbridge.app.data.DexBridgeStore
import com.dexbridge.app.data.DiscoveredMac
import com.dexbridge.app.data.SessionStatus
import com.dexbridge.app.network.BridgeClient
import com.dexbridge.app.network.BridgeResult
import com.dexbridge.app.service.BridgeNotifications
import com.dexbridge.app.service.toSessionStatus
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/** Handles the DeX Mode / Screen Mirror notification actions. */
class ActionReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_CONNECT_DEX = "CONNECT_DEX"
        const val ACTION_CONNECT_MIRROR = "CONNECT_MIRROR"
        private const val HANDSHAKE_BUDGET_MS = 15_000L
    }

    override fun onReceive(context: Context, intent: Intent) {
        val mode = when (intent.action) {
            ACTION_CONNECT_DEX -> BridgeMode.DEX
            ACTION_CONNECT_MIRROR -> BridgeMode.MIRROR
            else -> return
        }
        val mac = DiscoveredMac.fromIntent(intent) ?: return
        val appContext = context.applicationContext
        DexBridgeStore.init(appContext)

        // goAsync keeps the receiver alive while the TCP handshake runs off the main thread.
        val pending = goAsync()
        BridgeNotifications.showConnecting(appContext, mac, mode)
        DexBridgeStore.updateState { it.copy(session = SessionStatus.Connecting(mode)) }

        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                val result = withTimeoutOrNull(HANDSHAKE_BUDGET_MS) {
                    BridgeClient.requestSession(appContext, mac, mode)
                } ?: BridgeResult.Error("Timed out waiting for ${mac.serviceName}")
                BridgeNotifications.showResult(appContext, mac, mode, result)
                DexBridgeStore.updateState { it.copy(session = result.toSessionStatus(mode)) }
            } finally {
                pending.finish()
            }
        }
    }
}
