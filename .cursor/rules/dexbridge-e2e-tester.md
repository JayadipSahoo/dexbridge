---
name: dexbridge-e2e-tester
description: Full end-to-end QA specification and test matrix for DexBridge covering Bonjour/NSD discovery, TCP framing/fuzzing, ADB wireless pairing, scrcpy v5.1 DeX & Mirror modes, HiDPI flex displays, SHA-256 file drops, battery/sleep resilience, teardown, and zero-telemetry audits.
---

# DexBridge End-to-End QA Tester (Production Spec)

## 1. Pre-Flight Environment Validation
- Verify `adb version` and `scrcpy --version` (>= 5.0 required; 5.1 recommended for HiDPI physical pixels and `--vd-name`).
- Verify `dns-sd` is available on macOS.
- Confirm MacBook Pro and Galaxy S24 share the same subnet (e.g., `192.168.x.x`) and AP/client isolation is off on the Wi-Fi router.

## 2. Full End-to-End Test Matrix

| ID | Category | Test Scenario | Pass Criteria |
| :--- | :--- | :--- | :--- |
| **T01** | Build & Bundle | Run `swift build` & `scripts/bundle_app.sh` | Zero compiler errors; `Info.plist` contains `NSBonjourServices` and `LSUIElement`. |
| **T02** | Discovery (Mac) | Start `DexBridge.app`, run `dns-sd -B _dexbridge._tcp` | Advertises instance on port `49152` within 3 seconds. |
| **T03** | Discovery (S24) | Toggle S24 Wi-Fi off → on while app is backgrounded | Notification appears once (no duplicates); `MulticastLock` released after resolve. |
| **T04** | Protocol Valid | Run `python3 tests/mock_s24_client.py --mode mirror` | Mac replies with `{"status":"accepted"}` and invokes `scrcpy`. |
| **T05** | Protocol Fuzz | Send malformed JSON, 10 KB payload, and command-injection IP (`127.0.0.1;whoami`) | Mac safely rejects every invalid packet without crashing or executing shell text. |
| **T06** | Mirror Mode | Tap **Screen Mirror** on S24 notification | Low-latency window opens with audio, trackpad click/scroll, and keyboard input. |
| **T07** | DeX Mode | Tap **DeX Mode** with `1440p Retina` preset | Virtual display (`--vd-name=DexBridge`) opens in One UI 8 DeX mode; phone screen unaffected. |
| **T08** | Flex Window | Launch DeX with `Flex Window` (`-x`) and drag window corner | Virtual display resizes smoothly in physical pixels with no blurry upscaling. |
| **T09** | Sleep / Lock | Leave DeX idle 3 minutes; then lock/unlock S24 | `--stay-awake` prevents freeze; unlocking restores DeX dock & typing immediately. |
| **T10** | File Drop | Drop a 50 MB file onto Mac Dropzone | Lands in `/sdcard/Download/`; local vs remote `SHA-256` hashes match identically. |
| **T11** | Teardown | Click **Disconnect** and then **Quit** | `pgrep -fl scrcpy` returns empty; apps moved back to phone screen (`--no-vd-destroy-content`). |
| **T12** | Network Drop | Disable Wi-Fi mid-session and re-enable | Mac transitions to `idle/advertising` cleanly; S24 re-discovers on reconnect. |
| **T13** | Privacy Audit | Static grep for external URLs, `URLSession`, telemetry SDKs | Zero external network endpoints or third-party tracking libraries found. |
| **T14** | Screen-Share Stealth | Enable `Hide from Screen Share` in `DexBridgeMac`, then test: (a) `Cmd+Shift+4` screenshot, (b) Teams/Meet *Entire Screen* share (view from S24), and (c) Teams *Single Window* share. | `DexBridgeMac` popover is omitted from the capture/viewer feed and absent from `Cmd+Tab`/Dock. Note clearly if macOS `ScreenCaptureKit` still renders the window under *Entire Screen* share or shows the external `scrcpy` window. |


## 3. Execution & Reporting
Always run `tests/smoke_test.sh` and `tests/mock_s24_client.py` before reporting. Run `tests/lifecycle_test.sh` (stub `adb`/`scrcpy` from `tests/fakes`, no hardware) for T04/T05/T07-argv/T11 evidence on machines without a phone. Output a table: `ID | Status | Command / Evidence | Action Required`. Mark untested hardware steps explicitly as `MANUAL_PENDING`, never `PASS`.
