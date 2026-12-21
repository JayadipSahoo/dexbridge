package com.dexbridge.app.service

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.dexbridge.app.MainActivity
import com.dexbridge.app.R
import com.dexbridge.app.data.BridgeMode
import com.dexbridge.app.data.DiscoveredMac
import com.dexbridge.app.network.BridgeResult
import com.dexbridge.app.receiver.ActionReceiver

object BridgeNotifications {
    const val CHANNEL_CONNECT = "dexbridge_connect"
    const val CHANNEL_SERVICE = "dexbridge_service"
    const val ID_SERVICE = 1
    const val ID_PROMPT = 2

    private const val PROMPT_TIMEOUT_MS = 10 * 60 * 1000L

    fun ensureChannels(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_CONNECT,
                context.getString(R.string.channel_connect_name),
                NotificationManager.IMPORTANCE_HIGH,
            ).apply {
                description = context.getString(R.string.channel_connect_description)
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            },
        )
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_SERVICE,
                context.getString(R.string.channel_service_name),
                NotificationManager.IMPORTANCE_MIN,
            ).apply {
                description = context.getString(R.string.channel_service_description)
                setShowBadge(false)
            },
        )
    }

    fun serviceNotification(context: Context, text: String): Notification =
        NotificationCompat.Builder(context, CHANNEL_SERVICE)
            .setSmallIcon(R.drawable.ic_stat_dexbridge)
            .setContentTitle("DexBridge")
            .setContentText(text)
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(openAppIntent(context))
            .build()

    fun showPrompt(context: Context, mac: DiscoveredMac) {
        val notification = baseBuilder(context)
            .setContentTitle("${mac.serviceName} detected on Wi-Fi")
            .setContentText("Tap to launch Samsung DeX or mirror your screen")
            .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
            .setTimeoutAfter(PROMPT_TIMEOUT_MS)
            .addAction(0, "DeX Mode", actionIntent(context, mac, BridgeMode.DEX))
            .addAction(0, "Screen Mirror", actionIntent(context, mac, BridgeMode.MIRROR))
            .build()
        notify(context, ID_PROMPT, notification)
    }

    fun showConnecting(context: Context, mac: DiscoveredMac, mode: BridgeMode) {
        val notification = baseBuilder(context)
            .setContentTitle("Connecting to ${mac.serviceName}…")
            .setContentText("Starting ${mode.label}")
            .setProgress(0, 0, true)
            .setOnlyAlertOnce(true)
            .build()
        notify(context, ID_PROMPT, notification)
    }

    fun showResult(context: Context, mac: DiscoveredMac, mode: BridgeMode, result: BridgeResult) {
        val (title, text) = when (result) {
            is BridgeResult.Accepted -> "Connected to ${mac.serviceName} (${mode.label})" to result.message
            is BridgeResult.Busy -> "${mac.serviceName} is busy" to result.message
            is BridgeResult.Error -> "Couldn't connect to ${mac.serviceName}" to result.cause
        }
        val builder = baseBuilder(context)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setOnlyAlertOnce(true)
            .setTimeoutAfter(PROMPT_TIMEOUT_MS)
        if (result !is BridgeResult.Accepted) {
            builder.addAction(0, "Retry ${mode.label}", actionIntent(context, mac, mode))
        }
        notify(context, ID_PROMPT, builder.build())
    }

    fun cancelPrompt(context: Context) {
        NotificationManagerCompat.from(context).cancel(ID_PROMPT)
    }

    fun canNotify(context: Context): Boolean {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    }

    private fun baseBuilder(context: Context) =
        NotificationCompat.Builder(context, CHANNEL_CONNECT)
            .setSmallIcon(R.drawable.ic_stat_dexbridge)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(openAppIntent(context))

    @SuppressLint("MissingPermission")
    private fun notify(context: Context, id: Int, notification: Notification) {
        if (canNotify(context)) {
            NotificationManagerCompat.from(context).notify(id, notification)
        }
    }

    private fun actionIntent(context: Context, mac: DiscoveredMac, mode: BridgeMode): PendingIntent {
        val action = if (mode == BridgeMode.DEX) ActionReceiver.ACTION_CONNECT_DEX else ActionReceiver.ACTION_CONNECT_MIRROR
        val intent = mac.putInto(Intent(context, ActionReceiver::class.java).setAction(action))
        return PendingIntent.getBroadcast(
            context,
            mode.ordinal + 1,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun openAppIntent(context: Context): PendingIntent =
        PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
}
