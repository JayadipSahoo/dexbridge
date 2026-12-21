package com.dexbridge.app.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ElevatedCard
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.LargeTopAppBar
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.dexbridge.app.data.BridgeMode
import com.dexbridge.app.data.BridgeSettings
import com.dexbridge.app.data.BridgeUiState
import com.dexbridge.app.data.DefaultAction
import com.dexbridge.app.data.DiscoveredMac
import com.dexbridge.app.data.DisplayPreset
import com.dexbridge.app.data.SessionStatus

data class SystemHealth(
    val notificationsEnabled: Boolean = false,
    val batteryUnrestricted: Boolean = false,
    val adbReachable: Boolean? = null,
)

private val SamsungBlue = Color(0xFF3E91FF)
private val HealthyGreen = Color(0xFF3DDC84)
private val WarningAmber = Color(0xFFFFB74D)

private val DexBridgeColors = darkColorScheme(
    primary = SamsungBlue,
    onPrimary = Color.White,
    primaryContainer = Color(0xFF0D3B78),
    onPrimaryContainer = Color(0xFFD6E4FF),
    secondaryContainer = Color(0xFF26303F),
    onSecondaryContainer = Color(0xFFDCE6F7),
    background = Color(0xFF0B0B0F),
    onBackground = Color(0xFFF2F2F5),
    surface = Color(0xFF0B0B0F),
    onSurface = Color(0xFFF2F2F5),
    surfaceVariant = Color(0xFF22232A),
    onSurfaceVariant = Color(0xFFB4B6C0),
    surfaceContainerLow = Color(0xFF17181D),
    surfaceContainer = Color(0xFF1B1C22),
    surfaceContainerHigh = Color(0xFF22232A),
    outline = Color(0xFF3A3C45),
)

@Composable
fun DexBridgeTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = DexBridgeColors, content = content)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DexBridgeHomeScreen(
    state: BridgeUiState,
    settings: BridgeSettings,
    health: SystemHealth,
    onConnect: (BridgeMode) -> Unit,
    onSettingsChange: ((BridgeSettings) -> BridgeSettings) -> Unit,
    onFixNotifications: () -> Unit,
    onFixBattery: () -> Unit,
    onOpenDeveloperOptions: () -> Unit,
) {
    val scrollBehavior = TopAppBarDefaults.exitUntilCollapsedScrollBehavior()
    Scaffold(
        modifier = Modifier.nestedScroll(scrollBehavior.nestedScrollConnection),
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            LargeTopAppBar(
                title = { Text("DexBridge", fontWeight = FontWeight.SemiBold) },
                scrollBehavior = scrollBehavior,
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.background,
                    scrolledContainerColor = MaterialTheme.colorScheme.background,
                ),
            )
        },
        bottomBar = {
            PrimaryActionRow(
                enabled = state.mac != null && health.adbReachable == true && state.session !is SessionStatus.Connecting,
                connectingMode = (state.session as? SessionStatus.Connecting)?.mode,
                onConnect = onConnect,
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            HeroConnectionCard(state)
            SettingsCard(settings, onSettingsChange)
            HealthChecklist(health, onFixNotifications, onFixBattery, onOpenDeveloperOptions)
            OneUiTipBanner()
            Spacer(Modifier.height(8.dp))
        }
    }
}

// region Hero

@Composable
private fun HeroConnectionCard(state: BridgeUiState) {
    DexCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(72.dp), contentAlignment = Alignment.Center) {
                if (state.mac == null && state.wifiConnected) {
                    RadarPulse(color = MaterialTheme.colorScheme.primary)
                } else {
                    Box(
                        Modifier
                            .size(20.dp)
                            .background(if (state.mac != null) HealthyGreen else MaterialTheme.colorScheme.outline, CircleShape),
                    )
                }
            }
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                when {
                    !state.wifiConnected -> {
                        Text("Wi-Fi is off", style = MaterialTheme.typography.titleLarge)
                        Text(
                            "Join the same Wi-Fi network as your Mac",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    state.mac == null -> {
                        Text("Looking for your Mac…", style = MaterialTheme.typography.titleLarge)
                        Text(
                            "Open DexBridge on your MacBook Pro",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    else -> MacDetails(state.mac)
                }
            }
        }
        SessionLine(state.session)
    }
}

@Composable
private fun MacDetails(mac: DiscoveredMac) {
    StatusPill("Connected", HealthyGreen)
    Spacer(Modifier.height(6.dp))
    Text(mac.serviceName, style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
    Text(
        buildString {
            append(mac.host)
            mac.latencyMs?.let { append(" · ${it} ms") }
        },
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
    )
}

@Composable
private fun SessionLine(session: SessionStatus) {
    val (text, color) = when (session) {
        SessionStatus.Idle -> return
        is SessionStatus.Connecting -> "Starting ${session.mode.label}…" to MaterialTheme.colorScheme.primary
        is SessionStatus.Connected -> (session.message.ifBlank { "${session.mode.label} running" }) to HealthyGreen
        is SessionStatus.Failed -> session.message to WarningAmber
    }
    Spacer(Modifier.height(12.dp))
    Surface(color = color.copy(alpha = 0.12f), shape = RoundedCornerShape(12.dp)) {
        Text(
            text,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            style = MaterialTheme.typography.bodySmall,
            color = color,
        )
    }
}

@Composable
private fun StatusPill(text: String, color: Color) {
    Surface(color = color.copy(alpha = 0.16f), shape = CircleShape) {
        Text(
            text,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
            style = MaterialTheme.typography.labelMedium,
            color = color,
        )
    }
}

@Composable
private fun RadarPulse(color: Color) {
    val transition = rememberInfiniteTransition(label = "radar")
    val progress by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(1800, easing = LinearEasing), RepeatMode.Restart),
        label = "radarProgress",
    )
    Canvas(Modifier.fillMaxSize()) {
        val maxRadius = size.minDimension / 2
        repeat(3) { ring ->
            val p = (progress + ring / 3f) % 1f
            drawCircle(
                color = color.copy(alpha = (1f - p) * 0.6f),
                radius = maxRadius * p,
                style = Stroke(width = 2.dp.toPx()),
            )
        }
        drawCircle(color = color, radius = 6.dp.toPx())
    }
}

// endregion

// region Actions

@Composable
private fun PrimaryActionRow(enabled: Boolean, connectingMode: BridgeMode?, onConnect: (BridgeMode) -> Unit) {
    Surface(color = MaterialTheme.colorScheme.background) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Button(
                onClick = { onConnect(BridgeMode.DEX) },
                enabled = enabled,
                modifier = Modifier
                    .weight(1f)
                    .height(56.dp),
                shape = RoundedCornerShape(28.dp),
            ) {
                Text(if (connectingMode == BridgeMode.DEX) "Starting…" else "Start DeX")
            }
            FilledTonalButton(
                onClick = { onConnect(BridgeMode.MIRROR) },
                enabled = enabled,
                modifier = Modifier
                    .weight(1f)
                    .height(56.dp),
                shape = RoundedCornerShape(28.dp),
            ) {
                Text(if (connectingMode == BridgeMode.MIRROR) "Starting…" else "Screen Mirror")
            }
        }
    }
}

// endregion

// region Settings

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
private fun SettingsCard(settings: BridgeSettings, onChange: ((BridgeSettings) -> BridgeSettings) -> Unit) {
    DexCard {
        SectionTitle("Mode & Behavior")

        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Auto-prompt on Wi-Fi", style = MaterialTheme.typography.bodyLarge)
                Text(
                    "Notify when your Mac appears on this network",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Switch(checked = settings.autoPrompt, onCheckedChange = { checked -> onChange { it.copy(autoPrompt = checked) } })
        }

        Spacer(Modifier.height(16.dp))
        Text("DeX Display Preset", style = MaterialTheme.typography.bodyLarge)
        Spacer(Modifier.height(8.dp))
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            DisplayPreset.entries.forEach { preset ->
                FilterChip(
                    selected = settings.preset == preset,
                    onClick = { onChange { it.copy(preset = preset) } },
                    label = { Text(preset.label) },
                    shape = RoundedCornerShape(12.dp),
                )
            }
        }

        Spacer(Modifier.height(16.dp))
        Text("Default Action", style = MaterialTheme.typography.bodyLarge)
        Spacer(Modifier.height(8.dp))
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
            DefaultAction.entries.forEachIndexed { index, action ->
                SegmentedButton(
                    selected = settings.defaultAction == action,
                    onClick = { onChange { it.copy(defaultAction = action) } },
                    shape = SegmentedButtonDefaults.itemShape(index, DefaultAction.entries.size),
                    icon = {},
                    label = { Text(action.label, maxLines = 1, style = MaterialTheme.typography.labelMedium) },
                )
            }
        }
    }
}

// endregion

// region Health

@Composable
private fun HealthChecklist(
    health: SystemHealth,
    onFixNotifications: () -> Unit,
    onFixBattery: () -> Unit,
    onOpenDeveloperOptions: () -> Unit,
) {
    DexCard {
        SectionTitle("System Health")
        HealthRow(
            icon = Icons.Filled.Notifications,
            title = "Notifications",
            detail = if (health.notificationsEnabled) "Allowed" else "Needed for connect prompts",
            ok = health.notificationsEnabled,
            actionLabel = "Allow",
            onAction = onFixNotifications,
        )
        HealthRow(
            icon = Icons.Filled.Settings,
            title = "Battery: Unrestricted",
            detail = if (health.batteryUnrestricted) "One UI won't put discovery to sleep" else "One UI may stop background discovery",
            ok = health.batteryUnrestricted,
            actionLabel = "Fix",
            onAction = onFixBattery,
        )
        HealthRow(
            icon = Icons.Filled.Build,
            title = "Wireless Debugging",
            detail = when (health.adbReachable) {
                true -> "Port 5555 reachable"
                false -> "Port 5555 closed: run 'adb tcpip 5555' once over USB"
                null -> "Checking…"
            },
            ok = health.adbReachable == true,
            actionLabel = "Open",
            onAction = onOpenDeveloperOptions,
        )
    }
}

@Composable
private fun HealthRow(
    icon: ImageVector,
    title: String,
    detail: String,
    ok: Boolean,
    actionLabel: String,
    onAction: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge)
            Text(detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (ok) {
            Icon(Icons.Filled.CheckCircle, contentDescription = "OK", tint = HealthyGreen)
        } else {
            Icon(Icons.Filled.Warning, contentDescription = "Needs attention", tint = WarningAmber)
            TextButton(onClick = onAction) { Text(actionLabel) }
        }
    }
}

// endregion

@Composable
private fun OneUiTipBanner() {
    Surface(
        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.5f),
        shape = RoundedCornerShape(24.dp),
    ) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.Top) {
            Icon(Icons.Filled.Info, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer)
            Spacer(Modifier.width(12.dp))
            Text(
                "One UI 8 tip: if your S24 locks during DeX, unlock it to bring back the DeX taskbar and keyboard input.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onPrimaryContainer,
            )
        }
    }
}

@Composable
private fun DexCard(content: @Composable () -> Unit) {
    ElevatedCard(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        colors = CardDefaults.elevatedCardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow),
    ) {
        Column(Modifier.padding(20.dp)) { content() }
    }
}

@Composable
private fun SectionTitle(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.titleMedium,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.padding(bottom = 12.dp),
    )
}

@Preview(showBackground = true, backgroundColor = 0xFF0B0B0F)
@Composable
private fun HomePreview() {
    DexBridgeTheme {
        DexBridgeHomeScreen(
            state = BridgeUiState(
                wifiConnected = true,
                mac = DiscoveredMac("Axa's MacBook Pro", "192.168.1.20", 49152, 0, latencyMs = 4),
                adbReachable = true,
            ),
            settings = BridgeSettings(),
            health = SystemHealth(notificationsEnabled = true, batteryUnrestricted = false, adbReachable = true),
            onConnect = {},
            onSettingsChange = {},
            onFixNotifications = {},
            onFixBattery = {},
            onOpenDeveloperOptions = {},
        )
    }
}
