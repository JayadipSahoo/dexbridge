
---

### 2. Skill 1: Production macOS App & UI (`.cursor/rules/dexbridge-mac-ui-dev.md`)

```markdown
---
name: dexbridge-mac-ui-dev
description: Production macOS menu bar app architecture for DexBridge in Swift and SwiftUI (SwiftPM). Covers Info.plist local network/Bonjour entitlements, NWListener newline-framed TCP server, scrcpy v5.1 lifecycle management, One UI 8 DeX virtual displays, HiDPI scaling, drag-and-drop adb push with SHA-256 verification, and zero-telemetry guarantees.
---

# DexBridge macOS UI & Engine Developer (Production Spec)

## 1. App Configuration & Packaging (`Info.plist` + `scripts/bundle_app.sh`)
- Build as a SwiftPM executable (`macOS 13+`), packaged into `DexBridge.app` via `scripts/bundle_app.sh` so macOS enforces permissions and Bonjour properly.
- Mandatory `Info.plist` keys:
  - `LSUIElement = true` (menu bar agent, no Dock icon).
  - `NSLocalNetworkUsageDescription` = `"DexBridge uses your local Wi-Fi to discover and connect to your Samsung Galaxy S24."`
  - `NSBonjourServices` = `["_dexbridge._tcp"]` (without this, macOS Sequoia/modern macOS silently blocks Bonjour advertising).
  - `CFBundleIdentifier` = `com.local.dexbridge.mac`
- App Sandbox: **Disabled** (required to spawn `/opt/homebrew/bin/adb` and `/opt/homebrew/bin/scrcpy` child processes).

## 2. Networking & Framing (`BridgeServer.swift`)
- Bind `NWListener(using: .tcp, on: 49152)` with `listener.service = NWListener.Service(name: hostName, type: "_dexbridge._tcp")`.
- Enable `NWParameters.tcp.includePeerToPeer = true` and `allowLocalEndpointReuse = true`.
- **Framing:** Accumulate incoming chunks in a per-connection `Data` buffer until `\n` (0x0A). Enforce a **4 KB max payload cap** to prevent memory abuse.
- **Validation:**
  - Verify `version == 1`.
  - Validate `ip` strictly with `IPv4Address(req.ip)` or `IPv6Address(req.ip)`—**never** pass unvalidated strings to `Process` arguments (prevents command injection).
  - Validate `port` in `1024...65535`.
  - Validate `mode` strictly in `["dex", "mirror"]`.
- **Ack Response:** Send `{"version":1,"type":"ack","status":"accepted","message":"..."}` + `\n` before closing the socket.
- **Concurrency:** Serialize all session transitions via a single `@MainActor` state machine: `idle` → `advertising` → `connecting` → `connected(mode:device:)` → `disconnecting` / `error(String)`.

## 3. scrcpy v5.1 Process Manager (`ScrcpyManager.swift`)
- Auto-resolve binaries from `/opt/homebrew/bin/` and `/usr/local/bin/`. Check `scrcpy --version` at startup and warn inline if older than `v5.0` or missing.
- **Step A — `adb connect`:** Run `adb connect <ip>:<port>` with a 10-second timeout; verify stdout contains `connected to` or `already connected`.
- **Step B — `scrcpy` Argument Builder (v5.1 Flags):**
  - Base flags (both modes):
    - `-s <ip>:<port>`
    - `--stay-awake` (prevents Samsung doze freeze)
    - `--keep-active` (keeps session alive without altering Android system timeout)
    - `--no-vd-destroy-content` (moves apps back to phone screen instead of killing them on disconnect)
  - **Mirror mode:** Add `--window-title="Galaxy S24 Mirror"`.
  - **DeX mode (One UI 8 virtual display):**
    - `--vd-name=DexBridge` (custom virtual display name added in v5.1)
    - `--video-codec=h265`
    - `-b16M` (sharp bitrate for desktop text)
    - `--shortcut-mod=lsuper,rsuper`
    - Display presets:
      - `smooth`: `--new-display=1920x1080/160`
      - `retina`: `--new-display=2560x1440/213` (physical pixels in v5.1 for crisp HiDPI rendering)
      - `flex`: `--new-display --flex-display` (dynamically resizes virtual display with the macOS window)
  - **Hardware decoding:** On by default in scrcpy v5.x. Expose a toggle passing `--hwdec=disabled` as a fallback.
  - **Prohibited flag in DeX mode:** Never pass `--turn-screen-off` on Samsung One UI 8, as it triggers deep doze and freezes the virtual display.
- **Clean Shutdown:** Track `Process` PIDs; call `terminate()` (`SIGTERM`), wait 1.5s, and escalate to `kill(pid, SIGKILL)` if still alive. Hook `NSApplication.willTerminateNotification` so zero orphan processes remain.

## 4. File Drop Manager (`FileDropManager.swift`)
- Support `.onDrop(of: [.fileURL])` for single or multiple files.
- Resolve security-scoped URLs cleanly, push sequentially via `adb -s <ip>:<port> push <localPath> /sdcard/Download/`.
- Verify transfer success by comparing local `SHA-256` (`CryptoKit`) against `adb shell sha256sum "/sdcard/Download/<filename>"`.
- Emit UI state updates (`queued`, `transferring`, `verified`, `failed(reason)`).

## 5. SwiftUI Menu Bar UI (`MenuBarPopoverView.swift`)
- Fixed popover width `340pt`, `.ultraThinMaterial` background, crisp SF Symbols.
- **Header:** App icon, Mac hostname, animated status dot (Green = Connected, Blue = Advertising, Amber = Connecting, Red = Error), and active device IP pill.
- **Mode Switcher:** Two tactile cards (`DeX Desktop` / `Screen Mirror`) with one-click reconnect when a device is already paired.
- **DeX Preset Picker:** Segmented control (`1080p` | `1440p Retina` | `Flex Window`).
- **Dropzone Card:** Dashed `RoundedRectangle(cornerRadius: 12)` that scales and tints on drag hover, displaying last transferred file name and verification badge.
- **Collapsible Diagnostics Drawer:** Shows resolved `adb`/`scrcpy` versions, port `49152` listener state, and last stderr line on error.
- **Footer:** `HW Decode` toggle, `Disconnect` button, and `Quit`.

## 6. Security & Privacy Audit Rules
- Zero `URLSession` calls to external hosts.
- Zero third-party SwiftPM dependencies.
- Never log clipboard contents or full user file paths to disk.
