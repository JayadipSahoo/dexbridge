package com.dexbridge.app.data

import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.flow.updateAndGet

enum class BridgeMode(val wire: String, val label: String) {
    DEX("dex", "DeX"),
    MIRROR("mirror", "Screen Mirror"),
}

enum class DisplayPreset(val wire: String, val label: String) {
    SMOOTH("smooth", "1080p"),
    RETINA("retina", "1440p Retina"),
    FLEX("flex", "Flex Window"),
}

enum class DefaultAction(val label: String) {
    ASK("Always Ask"),
    AUTO_DEX("Auto DeX"),
    AUTO_MIRROR("Auto Mirror"),
}

/** A resolved `_dexbridge._tcp` service on the current Wi-Fi network. */
data class DiscoveredMac(
    val serviceName: String,
    val host: String,
    val port: Int,
    val networkHandle: Long,
    val latencyMs: Long? = null,
) {
    fun putInto(intent: Intent): Intent = intent
        .putExtra(EXTRA_NAME, serviceName)
        .putExtra(EXTRA_HOST, host)
        .putExtra(EXTRA_PORT, port)
        .putExtra(EXTRA_NETWORK, networkHandle)

    companion object {
        private const val EXTRA_NAME = "com.dexbridge.app.extra.MAC_NAME"
        private const val EXTRA_HOST = "com.dexbridge.app.extra.MAC_HOST"
        private const val EXTRA_PORT = "com.dexbridge.app.extra.MAC_PORT"
        private const val EXTRA_NETWORK = "com.dexbridge.app.extra.NETWORK"

        fun fromIntent(intent: Intent): DiscoveredMac? {
            val name = intent.getStringExtra(EXTRA_NAME) ?: return null
            val host = intent.getStringExtra(EXTRA_HOST) ?: return null
            val port = intent.getIntExtra(EXTRA_PORT, -1).takeIf { it in 1..65535 } ?: return null
            return DiscoveredMac(name, host, port, intent.getLongExtra(EXTRA_NETWORK, 0L))
        }
    }
}

sealed interface SessionStatus {
    data object Idle : SessionStatus
    data class Connecting(val mode: BridgeMode) : SessionStatus
    data class Connected(val mode: BridgeMode, val message: String) : SessionStatus
    data class Failed(val message: String) : SessionStatus
}

data class BridgeUiState(
    val wifiConnected: Boolean = false,
    val scanning: Boolean = false,
    val mac: DiscoveredMac? = null,
    /** `null` until the first local check of the Wireless Debugging port has run. */
    val adbReachable: Boolean? = null,
    val session: SessionStatus = SessionStatus.Idle,
)

data class BridgeSettings(
    val autoPrompt: Boolean = true,
    val preset: DisplayPreset = DisplayPreset.RETINA,
    val defaultAction: DefaultAction = DefaultAction.ASK,
)

/** Process-wide state shared by the service, the notification receiver and the Compose UI. */
object DexBridgeStore {
    private const val PREFS = "dexbridge_prefs"
    private const val KEY_AUTO_PROMPT = "auto_prompt"
    private const val KEY_PRESET = "preset"
    private const val KEY_DEFAULT_ACTION = "default_action"

    private val _state = MutableStateFlow(BridgeUiState())
    val state: StateFlow<BridgeUiState> = _state.asStateFlow()

    private val _settings = MutableStateFlow(BridgeSettings())
    val settings: StateFlow<BridgeSettings> = _settings.asStateFlow()

    @Volatile
    private var prefs: SharedPreferences? = null

    fun init(context: Context) {
        if (prefs != null) return
        synchronized(this) {
            if (prefs != null) return
            val p = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            prefs = p
            _settings.value = BridgeSettings(
                autoPrompt = p.getBoolean(KEY_AUTO_PROMPT, true),
                preset = enumOrDefault(p.getString(KEY_PRESET, null), DisplayPreset.RETINA),
                defaultAction = enumOrDefault(p.getString(KEY_DEFAULT_ACTION, null), DefaultAction.ASK),
            )
        }
    }

    fun updateState(transform: (BridgeUiState) -> BridgeUiState) = _state.update(transform)

    fun updateSettings(transform: (BridgeSettings) -> BridgeSettings) {
        val next = _settings.updateAndGet(transform)
        prefs?.edit {
            putBoolean(KEY_AUTO_PROMPT, next.autoPrompt)
            putString(KEY_PRESET, next.preset.name)
            putString(KEY_DEFAULT_ACTION, next.defaultAction.name)
        }
    }

    private inline fun <reified T : Enum<T>> enumOrDefault(name: String?, default: T): T =
        name?.let { runCatching { enumValueOf<T>(it) }.getOrNull() } ?: default
}
