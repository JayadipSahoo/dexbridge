import AppKit
import Combine
import SwiftUI

@main
struct DexBridgeMacApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    var body: some Scene {
        Settings { EmptyView() }
    }
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
    private let coordinator = SessionCoordinator()
    private var statusItem: NSStatusItem?
    private let popover = NSPopover()
    private var cancellables: Set<AnyCancellable> = []
    private var signalSources: [DispatchSourceSignal] = []

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        installTerminationSignalHandlers()

        let hosting = NSHostingController(
            rootView: MenuBarPopoverView()
                .environmentObject(coordinator)
                .environmentObject(coordinator.scrcpy)
                .environmentObject(coordinator.fileDrop)
                .environmentObject(coordinator.privacy)
        )
        hosting.sizingOptions = .preferredContentSize
        popover.contentViewController = hosting
        popover.behavior = .transient
        popover.animates = true

        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        if let button = item.button {
            button.image = NSImage(systemSymbolName: "laptopcomputer.and.iphone", accessibilityDescription: "DexBridge")
            button.image?.isTemplate = true
            button.target = self
            button.action = #selector(togglePopover(_:))
            button.toolTip = "DexBridge"
            // Status bar buttons can't be drop targets themselves; their hosting window forwards
            // NSDraggingDestination calls to its delegate.
            button.window?.registerForDraggedTypes([.fileURL])
            button.window?.delegate = self
        }
        statusItem = item

        coordinator.$pinPopover
            .sink { [weak self] pinned in self?.popover.behavior = pinned ? .applicationDefined : .transient }
            .store(in: &cancellables)
        coordinator.$state
            .sink { [weak self] state in self?.updateStatusIcon(for: state) }
            .store(in: &cancellables)

        NotificationCenter.default.addObserver(
            forName: NSApplication.willTerminateNotification, object: nil, queue: .main
        ) { [weak self] _ in
            MainActor.assumeIsolated { self?.coordinator.shutdown() }
        }

        coordinator.start()
    }

    /// Routes SIGTERM/SIGINT (`killall`, logout, Ctrl-C) through `NSApp.terminate` so scrcpy is never orphaned.
    private func installTerminationSignalHandlers() {
        for sig in [SIGTERM, SIGINT] {
            signal(sig, SIG_IGN)
            let source = DispatchSource.makeSignalSource(signal: sig, queue: .main)
            source.setEventHandler { NSApp.terminate(nil) }
            source.resume()
            signalSources.append(source)
        }
    }

    @objc private func togglePopover(_ sender: Any?) {
        guard let button = statusItem?.button else { return }
        if popover.isShown {
            popover.performClose(sender)
        } else {
            showPopover(from: button)
        }
    }

    private func showPopover(from button: NSStatusBarButton) {
        popover.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
        NSApp.activate(ignoringOtherApps: true)
        popover.contentViewController?.view.window?.makeKey()
        coordinator.privacy.applyToAllWindows()
    }

    private func updateStatusIcon(for state: SessionState) {
        guard let button = statusItem?.button else { return }
        let symbol: String
        switch state {
        case .connected: symbol = "laptopcomputer.and.iphone"
        case .error: symbol = "exclamationmark.triangle"
        case .connecting, .disconnecting: symbol = "arrow.triangle.2.circlepath"
        case .idle, .advertising: symbol = "laptopcomputer.and.iphone"
        }
        button.image = NSImage(systemSymbolName: symbol, accessibilityDescription: "DexBridge")
        button.image?.isTemplate = true
        button.appearsDisabled = state == .idle
    }

    // MARK: Drop files on the menu bar icon

    func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        fileURLs(from: sender).isEmpty ? [] : .copy
    }

    func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        let urls = fileURLs(from: sender)
        guard !urls.isEmpty else { return false }
        coordinator.fileDrop.enqueue(urls)
        if let button = statusItem?.button, !popover.isShown {
            showPopover(from: button)
        }
        return true
    }

    private func fileURLs(from info: NSDraggingInfo) -> [URL] {
        let options: [NSPasteboard.ReadingOptionKey: Any] = [.urlReadingFileURLsOnly: true]
        return info.draggingPasteboard.readObjects(forClasses: [NSURL.self], options: options) as? [URL] ?? []
    }
}
