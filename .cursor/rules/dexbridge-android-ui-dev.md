---
name: dexbridge-android-ui-dev
description: Production Android companion app specification for Samsung Galaxy S24 (Android 14-16 / One UI 8) using Kotlin, Jetpack Compose (Material 3), ForegroundService Wi-Fi auto-discovery, NsdManager debouncing, high-priority notification actions, TCP JSON signaling, and One UI battery/lock-screen resilience.
---

# DexBridge Android Companion & UI Developer (Production Spec)

## 1. Gradle & Manifest Requirements (`AndroidManifest.xml`)
- Min SDK: `29`, Target/Compile SDK: `36` (Android 16 / One UI 8).
- Required Permissions:
  - `INTERNET`
  - `ACCESS_WIFI_STATE`
  - `ACCESS_NETWORK_STATE`
  - `CHANGE_WIFI_MULTICAST_STATE` (critical for reliable NSD/mDNS multicast on Samsung Wi-Fi chips)
  - `POST_NOTIFICATIONS`
  - `FOREGROUND_SERVICE`
  - `FOREGROUND_SERVICE_CONNECTED_DEVICE` (required for Android 14+ foreground services doing local LAN device discovery)
  - `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`
- Register:
  - `BridgeDiscoveryService` with `android:foregroundServiceType="connectedDevice"` and `android:exported="false"`.
  - `ActionReceiver` with `android:exported="false"`.

## 2. Background Discovery Service (`BridgeDiscoveryService.kt`)
- **Wi-Fi Trigger:** Register `ConnectivityManager.NetworkCallback` with `NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI)`.
  - On `onAvailable`: Acquire `WifiManager.MulticastLock` (ref-counted, tagged `DexBridgeNSD`), start `NsdManager.discoverServices("_dexbridge._tcp.", PROTOCOL_DNS_SD, listener)`.
  - On `onLost`: Clear active Mac state, cancel pending prompt notification, stop discovery, and release `MulticastLock` to save battery.
- **Debouncing & Deduplication:**
  - Use a `ConcurrentHashMap<String, Long>` storing `<macServiceName>:<networkHandle>` → last prompt timestamp. Suppress duplicate prompts within the same Wi-Fi session (cooldown: 10 minutes or until user disconnects/reconnects Wi-Fi).
- **Resolution Safety:** Serialize `nsdManager.resolveService()` calls using a `Mutex` or single-thread queue (Android throws `FAILURE_ALREADY_ACTIVE` if two resolves run concurrently).
- **One UI Compatibility:** Also run a lightweight TCP health check against the phone's own local IP on port `5555` so the UI accurately warns the user if Wireless Debugging isn't active yet.

## 3. Notification UX (`BridgeDiscoveryService` + `ActionReceiver`)
- Channel ID: `dexbridge_connect`, Importance: `IMPORTANCE_HIGH`, Lockscreen visibility: `VISIBILITY_PUBLIC`.
- When Mac is resolved:
  - Title: `<Mac Hostname> detected on Wi-Fi`
  - Body: `Tap to launch Samsung DeX or mirror your screen`
  - Action 1: **`DeX Mode`** → `PendingIntent.getBroadcast` (`action = "CONNECT_DEX"`, `FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE`).
  - Action 2: **`Screen Mirror`** → `PendingIntent.getBroadcast` (`action = "CONNECT_MIRROR"`, `FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE`).
- In `ActionReceiver`: Use `goAsync()` so the background coroutine completes the TCP handshake cleanly without the BroadcastReceiver timing out. Update the notification to `"Connected to <Mac Name> (<Mode>)"` or show an error message if the Mac rejected or timed out.

## 4. Network Client (`BridgeClient.kt`)
- Obtain the active Wi-Fi IPv4 address via `ConnectivityManager.getLinkProperties(activeNetwork)` (never rely solely on deprecated `WifiManager.connectionInfo.ipAddress`).
- Open a `Socket` with `connectTimeout = 4000ms` and `soTimeout = 5000ms` on `Dispatchers.IO`.
- Write newline-terminated JSON payload (`\n`), flush, read a single `\n`-terminated ack line, and return a sealed `BridgeResult` (`Accepted(msg)`, `Busy(msg)`, `Error(cause)`).

## 5. Jetpack Compose Material 3 UI (`DexBridgeHomeScreen.kt`)
- Follow One UI spacing & ergonomics: dark-first palette, `24.dp` rounded elevated cards, thumb-friendly bottom controls.
- Sections:
  1. **Hero Connection Card:** Pulsing radar icon when scanning; solid connected pill when Mac is discovered; displays Mac name, resolved IP, and TCP latency (`ms`).
  2. **Primary Action Row:** Filled `Start DeX` button + Tonal `Screen Mirror` button (disabled cleanly when no Mac is discovered or Wireless ADB port `5555` is closed).
  3. **Mode & Behavior Settings Card:**
     - `Auto-prompt on Wi-Fi` toggle
     - `DeX Display Preset` chips (`1080p`, `1440p Retina`, `Flex Window`)
     - `Default Action` selector (`Always Ask`, `Auto DeX`, `Auto Mirror`)
  4. **System Health Checklist:** Live green/amber status rows for:
     - Notification permission (`POST_NOTIFICATIONS`)
     - Battery set to **Unrestricted** (button deep-links to `ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`)
     - Wireless Debugging (`port 5555` reachable locally)
  5. **One UI 8 Tip Banner:** Compact note explaining that unlocking the S24 restores the DeX taskbar and keyboard input if the phone locks.
## 7. Screen-Share Stealth Mode (`ScreenSharePrivacyController.swift`)
- Add a `@Published var hideFromScreenShare: Bool = false` toggle in the menu bar popover footer.
- When enabled:
  - Set `NSApp.setActivationPolicy(.accessory)` to keep the app out of the Dock and `Cmd+Tab` switcher.
  - Set `window.sharingType = .none`, `window.level = .floating`, and `collectionBehavior.insert([.canJoinAllSpaces, .fullScreenAuxiliary])` on every window in `NSApp.windows`.
  - Observe `NSWindow.didBecomeKeyNotification` and re-apply `sharingType = .none` to any newly spawned popover, sheet, or settings window.
- When disabled, revert `sharingType = .readOnly` and `level = .normal`.
- **Important Limitation:** Add a subtle inline note next to the toggle stating that `sharingType = .none` is a legacy flag on macOS 15+ (behavior varies across capture engines like `ScreenCaptureKit`) and only hides `DexBridgeMac` windows—not the external `scrcpy` SDL process window.
