import AppKit
import Combine

/// "Hide from Screen Share" stealth mode.
///
/// Limitations (surfaced in the UI next to the toggle as well):
/// - `NSWindow.sharingType = .none` is a legacy flag. On macOS 15+ its effect depends on the capture
///   engine: legacy `CGWindowList` captures honour it, but `ScreenCaptureKit`-based capture (used by
///   modern Teams / Zoom / Meet "Entire Screen" sharing) may still render the window.
/// - It only affects windows owned by DexBridgeMac. The `scrcpy` SDL window that shows DeX / Mirror
///   is a separate process and is never hidden by this flag.
/// - During calls, share a single window (Teams/Zoom "Window" share) rather than the entire screen
///   while DeX or Mirror is running.
@MainActor
final class ScreenSharePrivacyController: ObservableObject {
    static let limitationNote = "Legacy flag on macOS 15+: ScreenCaptureKit-based sharing may still show DexBridge, and the separate scrcpy window is never hidden. Prefer single-window sharing in Teams/Zoom during DeX or Mirror."

    @Published var hideFromScreenShare: Bool {
        didSet {
            guard hideFromScreenShare != oldValue else { return }
            UserDefaults.standard.set(hideFromScreenShare, forKey: Self.defaultsKey)
            applyToAllWindows()
        }
    }

    private static let defaultsKey = "hideFromScreenShare"

    /// Original window levels, so disabling stealth restores popovers/panels to where AppKit put them.
    private let originalLevels = NSMapTable<NSWindow, NSNumber>.weakToStrongObjects()
    private var observers: [NSObjectProtocol] = []

    init() {
        hideFromScreenShare = UserDefaults.standard.bool(forKey: Self.defaultsKey)
    }

    func activate() {
        NSApp.setActivationPolicy(.accessory)
        let center = NotificationCenter.default
        for name in [NSWindow.didBecomeKeyNotification, NSWindow.didBecomeMainNotification, NSPopover.didShowNotification] {
            observers.append(center.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
                MainActor.assumeIsolated {
                    if let window = note.object as? NSWindow {
                        self?.apply(to: window)
                    } else {
                        self?.applyToAllWindows()
                    }
                }
            })
        }
        applyToAllWindows()
    }

    func applyToAllWindows() {
        NSApp.windows.forEach(apply(to:))
    }

    func apply(to window: NSWindow) {
        if hideFromScreenShare {
            NSApp.setActivationPolicy(.accessory)
            window.sharingType = .none
            if originalLevels.object(forKey: window) == nil {
                originalLevels.setObject(NSNumber(value: window.level.rawValue), forKey: window)
            }
            if window.level.rawValue < NSWindow.Level.floating.rawValue {
                window.level = .floating
            }
            window.collectionBehavior.insert([.canJoinAllSpaces, .fullScreenAuxiliary])
        } else {
            window.sharingType = .readOnly
            if let original = originalLevels.object(forKey: window) {
                window.level = NSWindow.Level(rawValue: original.intValue)
                originalLevels.removeObject(forKey: window)
            }
        }
    }
}
