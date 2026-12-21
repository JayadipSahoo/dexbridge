package com.dexbridge.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import androidx.core.net.toUri
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import com.dexbridge.app.data.BridgeMode
import com.dexbridge.app.data.DexBridgeStore
import com.dexbridge.app.data.SessionStatus
import com.dexbridge.app.network.BridgeClient
import com.dexbridge.app.service.BridgeDiscoveryService
import com.dexbridge.app.service.BridgeNotifications
import com.dexbridge.app.service.toSessionStatus
import com.dexbridge.app.ui.DexBridgeHomeScreen
import com.dexbridge.app.ui.DexBridgeTheme
import com.dexbridge.app.ui.SystemHealth
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private var health by mutableStateOf(SystemHealth())

    private val notificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { refreshHealth() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        DexBridgeStore.init(this)
        BridgeNotifications.ensureChannels(this)
        BridgeDiscoveryService.start(this)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission()) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }

        setContent {
            DexBridgeTheme {
                val state by DexBridgeStore.state.collectAsStateWithLifecycle()
                val settings by DexBridgeStore.settings.collectAsStateWithLifecycle()

                LifecycleResumeEffect(Unit) {
                    refreshHealth()
                    BridgeDiscoveryService.refresh(this@MainActivity)
                    onPauseOrDispose { }
                }

                DexBridgeHomeScreen(
                    state = state,
                    settings = settings,
                    health = health.copy(adbReachable = state.adbReachable),
                    onConnect = ::connect,
                    onSettingsChange = { transform -> DexBridgeStore.updateSettings(transform) },
                    onFixNotifications = ::fixNotifications,
                    onFixBattery = ::requestUnrestrictedBattery,
                    onOpenDeveloperOptions = ::openDeveloperOptions,
                )
            }
        }
    }

    private fun connect(mode: BridgeMode) {
        val mac = DexBridgeStore.state.value.mac ?: return
        DexBridgeStore.updateState { it.copy(session = SessionStatus.Connecting(mode)) }
        lifecycleScope.launch {
            val result = BridgeClient.requestSession(this@MainActivity, mac, mode)
            DexBridgeStore.updateState { it.copy(session = result.toSessionStatus(mode)) }
        }
    }

    private fun refreshHealth() {
        val power = getSystemService(PowerManager::class.java)
        health = health.copy(
            notificationsEnabled = BridgeNotifications.canNotify(this),
            batteryUnrestricted = power?.isIgnoringBatteryOptimizations(packageName) == true,
        )
    }

    private fun hasNotificationPermission(): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    private fun fixNotifications() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission() &&
            shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)
        ) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            return
        }
        startActivity(
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName),
        )
    }

    @SuppressLint("BatteryLife")
    private fun requestUnrestrictedBattery() {
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, "package:$packageName".toUri())
        runCatching { startActivity(intent) }
            .onFailure { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
    }

    private fun openDeveloperOptions() {
        runCatching { startActivity(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS)) }
            .onFailure { startActivity(Intent(Settings.ACTION_SETTINGS)) }
    }
}
