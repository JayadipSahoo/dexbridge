import AppKit
import Combine
import os

enum SessionState: Equatable {
    case idle
    case advertising
    case connecting(mode: BridgeMode, device: DeviceEndpoint)
    case connected(mode: BridgeMode, device: DeviceEndpoint)
    case disconnecting
    case error(String)

    var isBusy: Bool {
        switch self {
        case .connecting, .connected, .disconnecting: return true
        default: return false
        }
    }

    var activeDevice: DeviceEndpoint? {
        switch self {
        case .connecting(_, let device), .connected(_, let device): return device
        default: return nil
        }
    }

    var activeMode: BridgeMode? {
        switch self {
        case .connecting(let mode, _), .connected(let mode, _): return mode
        default: return nil
        }
    }
}

/// Single main-actor state machine for every session transition:
/// `idle → advertising → connecting → connected(mode:device:) → disconnecting | error`.
@MainActor
final class SessionCoordinator: ObservableObject {
    @Published private(set) var state: SessionState = .idle
    @Published private(set) var listenerStatus: ListenerStatus = .stopped
    @Published private(set) var lastDevice: DeviceEndpoint?
    @Published private(set) var lastError: String?
    @Published var preset: DisplayPreset {
        didSet { UserDefaults.standard.set(preset.rawValue, forKey: Keys.preset) }
    }
    @Published var hardwareDecoding: Bool {
        didSet { UserDefaults.standard.set(hardwareDecoding, forKey: Keys.hardwareDecoding) }
    }
    @Published var pinPopover = false

    let hostName: String
    let scrcpy = ScrcpyManager()
    let fileDrop = FileDropManager()
    let privacy = ScreenSharePrivacyController()

    private enum Keys {
        static let preset = "dexPreset"
        static let hardwareDecoding = "hardwareDecoding"
    }

    private let log = Logger(subsystem: "com.local.dexbridge.mac", category: "Session")
    private var server: BridgeServer?
    private var childChanges: Set<AnyCancellable> = []

    init() {
        hostName = Host.current().localizedName ?? "Mac"
        preset = UserDefaults.standard.string(forKey: Keys.preset).flatMap(DisplayPreset.init) ?? .retina
        hardwareDecoding = UserDefaults.standard.object(forKey: Keys.hardwareDecoding) as? Bool ?? true

        // Nested ObservableObjects don't propagate changes; forward them so views refresh.
        for publisher in [scrcpy.objectWillChange, fileDrop.objectWillChange, privacy.objectWillChange] {
            publisher.sink { [weak self] _ in self?.objectWillChange.send() }.store(in: &childChanges)
        }

        scrcpy.onExit = { [weak self] reason in self?.scrcpyExited(reason) }
        fileDrop.resolveTarget = { [weak self] in
            guard let self else { throw FileDropManager.DropError.noDevice }
            return try await self.pushTarget()
        }
    }

    func start() {
        privacy.activate()
        let server = BridgeServer(
            requestHandler: { [weak self] request in
                await self?.handle(request) ?? AckResponse(.error, "DexBridge is shutting down")
            },
            statusHandler: { [weak self] status in
                Task { @MainActor in self?.listenerChanged(status) }
            }
        )
        self.server = server
        server.start(serviceName: hostName)
        Task { await scrcpy.ensureProbed() }
    }

    // MARK: Transitions

    private func listenerChanged(_ status: ListenerStatus) {
        listenerStatus = status
        switch (status, state) {
        case (.advertising, .idle):
            state = .advertising
        case (.failed(let reason), .idle), (.failed(let reason), .advertising):
            state = .error("Listener: \(reason)")
        case (.advertising, .error):
            if lastError == nil { state = .advertising }
        default:
            break
        }
    }

    /// Handles a validated request from the phone and returns the ack to send back.
    func handle(_ request: ConnectRequest) async -> AckResponse {
        if state.isBusy {
            if state.activeDevice == request.device, state.activeMode == request.mode {
                return AckResponse(.busy, "Already running \(request.mode.displayName) for \(request.device.name)")
            }
            return AckResponse(.busy, "Mac is busy with another session")
        }

        await scrcpy.ensureProbed()
        if scrcpy.toolchain.adbURL == nil {
            return AckResponse(.error, ScrcpyError.adbMissing.errorDescription ?? "adb missing")
        }
        if scrcpy.toolchain.scrcpyURL == nil {
            return AckResponse(.error, ScrcpyError.scrcpyMissing.errorDescription ?? "scrcpy missing")
        }
        // Re-check: another request may have started a session while probing.
        if state.isBusy {
            return AckResponse(.busy, "Mac is busy with another session")
        }

        if let preset = request.preset { self.preset = preset }
        begin(mode: request.mode, device: request.device)
        return AckResponse(.accepted, request.mode == .dex ? "Launching DeX" : "Launching Screen Mirror")
    }

    /// One-click reconnect from the menu bar using the last paired phone.
    func reconnect(mode: BridgeMode) {
        guard let device = lastDevice, !state.isBusy else { return }
        begin(mode: mode, device: device)
    }

    private func begin(mode: BridgeMode, device: DeviceEndpoint) {
        state = .connecting(mode: mode, device: device)
        lastDevice = device
        lastError = nil
        let config = LaunchConfig(mode: mode, device: device, preset: preset, hardwareDecoding: hardwareDecoding)
        Task { await runSession(config) }
    }

    private func runSession(_ config: LaunchConfig) async {
        do {
            try await scrcpy.adbConnect(config.device)
            guard case .connecting = state else { return }
            try scrcpy.launch(config)
            state = .connected(mode: config.mode, device: config.device)
        } catch {
            guard case .connecting = state else { return }
            fail((error as? LocalizedError)?.errorDescription ?? error.localizedDescription)
        }
    }

    private func scrcpyExited(_ reason: ScrcpyExit) {
        switch reason {
        case .requested, .closedByUser:
            settle()
        case .crashed(let status, let lastError):
            fail(lastError ?? "scrcpy exited with status \(status)")
        }
    }

    func disconnect() {
        guard state.isBusy || scrcpy.isRunning else { return }
        let device = state.activeDevice ?? lastDevice
        state = .disconnecting
        Task {
            await scrcpy.stop()
            if let device { await scrcpy.adbDisconnect(device) }
            settle()
        }
    }

    func dismissError() {
        lastError = nil
        settle()
    }

    private func fail(_ message: String) {
        log.error("Session error: \(message, privacy: .public)")
        lastError = message
        state = .error(message)
    }

    private func settle() {
        if case .advertising = listenerStatus {
            state = .advertising
        } else {
            state = .idle
        }
    }

    // MARK: File drop

    private func pushTarget() async throws -> PushTarget {
        guard let device = state.activeDevice ?? lastDevice else {
            throw FileDropManager.DropError.noDevice
        }
        if case .connected = state {} else {
            try await scrcpy.adbConnect(device)
        }
        guard let adb = scrcpy.toolchain.adbURL else { throw ScrcpyError.adbMissing }
        return PushTarget(adb: adb, serial: device.serial, environment: scrcpy.childEnvironment)
    }

    // MARK: Shutdown

    func shutdown() {
        scrcpy.stopSync()
        server?.stop()
        if let device = lastDevice, let adb = scrcpy.toolchain.adbURL {
            let process = Process()
            process.executableURL = adb
            process.arguments = ["disconnect", device.serial]
            process.environment = scrcpy.childEnvironment
            process.standardOutput = FileHandle.nullDevice
            process.standardError = FileHandle.nullDevice
            try? process.run()
        }
    }
}
