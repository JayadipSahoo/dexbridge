import AppKit
import Foundation
import os

struct ToolchainInfo: Equatable {
    var adbURL: URL?
    var scrcpyURL: URL?
    var adbVersion: String?
    var scrcpyVersion: String?
    var scrcpyFlags: Set<String> = []
    var probed = false

    static let minimumScrcpyMajor = 5

    var scrcpyMajorMinor: (Int, Int)? {
        guard let scrcpyVersion else { return nil }
        let parts = scrcpyVersion.split(separator: ".").compactMap { Int($0) }
        guard let major = parts.first else { return nil }
        return (major, parts.count > 1 ? parts[1] : 0)
    }

    var warnings: [String] {
        guard probed else { return [] }
        var result: [String] = []
        if adbURL == nil { result.append("adb not found. Install with: brew install android-platform-tools") }
        if scrcpyURL == nil {
            result.append("scrcpy not found. Install with: brew install scrcpy")
        } else if let (major, _) = scrcpyMajorMinor, major < Self.minimumScrcpyMajor {
            result.append("scrcpy \(scrcpyVersion ?? "?") is older than v5.0; DeX presets may be degraded. Run: brew upgrade scrcpy")
        }
        return result
    }

    /// When `--help` couldn't be parsed, assume the documented v5.1 flag set is available.
    func supports(_ flag: String) -> Bool {
        scrcpyFlags.isEmpty || scrcpyFlags.contains(flag)
    }
}

struct LaunchConfig: Equatable {
    let mode: BridgeMode
    let device: DeviceEndpoint
    let preset: DisplayPreset
    let hardwareDecoding: Bool
}

enum ScrcpyArguments {
    /// Builds the scrcpy v5.1 argv for a session. Returns warnings for optional flags the installed
    /// scrcpy doesn't support (they're dropped rather than making scrcpy refuse to start).
    static func build(_ config: LaunchConfig, toolchain: ToolchainInfo) -> (arguments: [String], warnings: [String]) {
        var args = ["-s", config.device.serial, "--stay-awake"]
        var warnings: [String] = []

        func optional(_ flag: String, _ value: String? = nil) {
            if toolchain.supports(flag) {
                args.append(value.map { "\(flag)=\($0)" } ?? flag)
            } else {
                warnings.append("Installed scrcpy lacks \(flag); skipped")
            }
        }

        optional("--keep-active")

        switch config.mode {
        case .mirror:
            args.append("--window-title=\(config.device.name) Mirror")

        case .dex:
            args.append("--window-title=\(config.device.name) DeX")
            // Only meaningful with a virtual display; mirror mode has none.
            optional("--no-vd-destroy-content")
            optional("--vd-name", "DexBridge")
            args += ["--video-codec=h265", "-b16M", "--shortcut-mod=lsuper,rsuper"]
            switch config.preset {
            case .smooth:
                args.append("--new-display=1920x1080/160")
            case .retina:
                args.append("--new-display=2560x1440/213")
            case .flex:
                args.append("--new-display")
                optional("--flex-display")
            }
        }

        if !config.hardwareDecoding {
            optional("--hwdec", "disabled")
        }

        // `--turn-screen-off` sends One UI 8 into deep doze and freezes the DeX virtual display.
        args.removeAll { $0 == "--turn-screen-off" || $0 == "-S" }
        return (args, warnings)
    }
}

enum ScrcpyError: LocalizedError {
    case adbMissing
    case scrcpyMissing
    case dexUnsupported(String)
    case adbConnectFailed(String)
    case deviceUnauthorized
    case launchFailed(String)

    var errorDescription: String? {
        switch self {
        case .adbMissing: return "adb not found (brew install android-platform-tools)"
        case .scrcpyMissing: return "scrcpy not found (brew install scrcpy)"
        case .dexUnsupported(let version): return "scrcpy \(version) has no virtual display support; upgrade to v5.1+"
        case .adbConnectFailed(let detail): return "adb connect failed: \(detail)"
        case .deviceUnauthorized: return "Phone hasn't authorized this Mac. Accept the debugging prompt on your phone."
        case .launchFailed(let detail): return "Could not start scrcpy: \(detail)"
        }
    }
}

enum ScrcpyExit: Equatable {
    case requested
    case closedByUser
    case crashed(status: Int32, lastError: String?)
}

/// Owns the external `scrcpy` process (one session at a time) and the `adb` helper calls around it.
@MainActor
final class ScrcpyManager: ObservableObject {
    @Published private(set) var toolchain = ToolchainInfo()
    @Published private(set) var isRunning = false
    @Published private(set) var lastStderrLine: String?
    @Published private(set) var launchWarnings: [String] = []

    var onExit: ((ScrcpyExit) -> Void)?

    /// `DEXBRIDGE_TOOL_DIR` lets the lifecycle test substitute stub adb/scrcpy binaries.
    private static let searchPaths: [String] = {
        let homebrew = ["/opt/homebrew/bin", "/usr/local/bin"]
        guard let override = ProcessInfo.processInfo.environment["DEXBRIDGE_TOOL_DIR"], !override.isEmpty else {
            return homebrew
        }
        return [override] + homebrew
    }()
    private static let stopGracePeriod: TimeInterval = 1.5

    private let log = Logger(subsystem: "com.local.dexbridge.mac", category: "Scrcpy")
    private var process: Process?
    private var stopRequested = false
    private var probeTask: Task<Void, Never>?

    // MARK: Toolchain

    func ensureProbed() async {
        if toolchain.probed { return }
        if probeTask == nil {
            probeTask = Task { await self.probe() }
        }
        await probeTask?.value
    }

    func reprobe() async {
        probeTask = nil
        toolchain = ToolchainInfo()
        await ensureProbed()
    }

    private func probe() async {
        var info = ToolchainInfo()
        info.adbURL = Self.resolve("adb")
        info.scrcpyURL = Self.resolve("scrcpy")

        if let adb = info.adbURL, let out = try? await ProcessRunner.run(adb, ["version"], timeout: 5) {
            let lines = out.stdout.split(separator: "\n").map(String.init)
            info.adbVersion = lines.first { $0.hasPrefix("Version ") }?.replacingOccurrences(of: "Version ", with: "")
                ?? lines.first?.replacingOccurrences(of: "Android Debug Bridge version ", with: "")
        }
        if let scrcpy = info.scrcpyURL {
            if let out = try? await ProcessRunner.run(scrcpy, ["--version"], timeout: 5) {
                info.scrcpyVersion = Self.firstMatch(#"scrcpy\s+v?(\d+(?:\.\d+)*)"#, in: out.combined)
            }
            if let out = try? await ProcessRunner.run(scrcpy, ["--help"], timeout: 5) {
                info.scrcpyFlags = Self.flags(in: out.combined)
            }
        }
        info.probed = true
        toolchain = info
        info.warnings.forEach { log.warning("\($0, privacy: .public)") }
    }

    private static func resolve(_ tool: String) -> URL? {
        searchPaths
            .map { URL(fileURLWithPath: $0).appendingPathComponent(tool) }
            .first { FileManager.default.isExecutableFile(atPath: $0.path) }
    }

    private static func firstMatch(_ pattern: String, in text: String) -> String? {
        guard let regex = try? NSRegularExpression(pattern: pattern),
              let match = regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)),
              let range = Range(match.range(at: 1), in: text) else { return nil }
        return String(text[range])
    }

    private static func flags(in help: String) -> Set<String> {
        guard let regex = try? NSRegularExpression(pattern: #"--[a-z0-9][a-z0-9-]+"#) else { return [] }
        let matches = regex.matches(in: help, range: NSRange(help.startIndex..., in: help))
        return Set(matches.compactMap { Range($0.range, in: help).map { String(help[$0]) } })
    }

    /// Environment for child processes so scrcpy uses the same adb binary we resolved.
    var childEnvironment: [String: String] {
        var env = ProcessInfo.processInfo.environment
        let toolDirs = [toolchain.adbURL, toolchain.scrcpyURL]
            .compactMap { $0?.deletingLastPathComponent().path }
        env["PATH"] = (toolDirs + Self.searchPaths + ["/usr/bin", "/bin"]).joined(separator: ":")
        if let adb = toolchain.adbURL { env["ADB"] = adb.path }
        return env
    }

    // MARK: adb

    func adbConnect(_ device: DeviceEndpoint) async throws {
        await ensureProbed()
        guard let adb = toolchain.adbURL else { throw ScrcpyError.adbMissing }

        let out = try await ProcessRunner.run(adb, ["connect", device.serial], timeout: 10, environment: childEnvironment)
        let text = out.combined.lowercased()
        let connected = text.contains("connected to") && !text.contains("cannot") && !text.contains("failed")
        guard !out.timedOut, connected else {
            let detail = out.timedOut ? "timed out after 10s" : (out.combined.split(separator: "\n").last.map(String.init) ?? "no output")
            throw ScrcpyError.adbConnectFailed(detail)
        }

        let state = try await ProcessRunner.run(adb, ["-s", device.serial, "get-state"], timeout: 5, environment: childEnvironment)
        if state.combined.lowercased().contains("unauthorized") {
            throw ScrcpyError.deviceUnauthorized
        }
    }

    func adbDisconnect(_ device: DeviceEndpoint) async {
        guard let adb = toolchain.adbURL else { return }
        _ = try? await ProcessRunner.run(adb, ["disconnect", device.serial], timeout: 5, environment: childEnvironment)
    }

    // MARK: scrcpy session

    func launch(_ config: LaunchConfig) throws {
        guard let scrcpy = toolchain.scrcpyURL else { throw ScrcpyError.scrcpyMissing }
        if config.mode == .dex, !toolchain.supports("--new-display") {
            throw ScrcpyError.dexUnsupported(toolchain.scrcpyVersion ?? "unknown")
        }
        guard process == nil else { throw ScrcpyError.launchFailed("a session is already running") }

        let (arguments, warnings) = ScrcpyArguments.build(config, toolchain: toolchain)
        launchWarnings = warnings
        lastStderrLine = nil
        stopRequested = false

        let process = Process()
        process.executableURL = scrcpy
        process.arguments = arguments
        process.environment = childEnvironment
        process.standardInput = FileHandle.nullDevice

        let outPipe = Pipe(), errPipe = Pipe()
        process.standardOutput = outPipe
        process.standardError = errPipe
        for handle in [outPipe.fileHandleForReading, errPipe.fileHandleForReading] {
            handle.readabilityHandler = { [weak self] h in
                let chunk = h.availableData
                guard !chunk.isEmpty else {
                    h.readabilityHandler = nil
                    return
                }
                let lines = String(decoding: chunk, as: UTF8.self)
                    .split(whereSeparator: \.isNewline)
                    .map { $0.trimmingCharacters(in: .whitespaces) }
                    .filter { !$0.isEmpty }
                guard let last = lines.last(where: { $0.contains("ERROR") }) ?? lines.last else { return }
                Task { @MainActor in self?.lastStderrLine = last }
            }
        }

        process.terminationHandler = { [weak self] finished in
            let status = finished.terminationStatus
            outPipe.fileHandleForReading.readabilityHandler = nil
            errPipe.fileHandleForReading.readabilityHandler = nil
            Task { @MainActor in self?.handleExit(status: status) }
        }

        log.info("Launching scrcpy (\(config.mode.rawValue, privacy: .public)) with \(arguments.count) args")
        do {
            try process.run()
        } catch {
            throw ScrcpyError.launchFailed(error.localizedDescription)
        }
        self.process = process
        isRunning = true
    }

    private func handleExit(status: Int32) {
        process = nil
        isRunning = false
        let reason: ScrcpyExit
        if stopRequested {
            reason = .requested
        } else if status == 0 {
            reason = .closedByUser
        } else {
            reason = .crashed(status: status, lastError: lastStderrLine)
        }
        stopRequested = false
        onExit?(reason)
    }

    /// SIGTERM, wait up to 1.5 s, then SIGKILL.
    func stop() async {
        guard let process, process.isRunning else { return }
        stopRequested = true
        process.terminate()
        let deadline = Date().addingTimeInterval(Self.stopGracePeriod)
        while process.isRunning, Date() < deadline {
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        if process.isRunning {
            log.warning("scrcpy ignored SIGTERM; sending SIGKILL")
            kill(process.processIdentifier, SIGKILL)
        }
    }

    /// Blocking variant for `applicationWillTerminate`, where no further run-loop turns are guaranteed.
    func stopSync() {
        guard let process, process.isRunning else { return }
        stopRequested = true
        process.terminate()
        let deadline = Date().addingTimeInterval(Self.stopGracePeriod)
        while process.isRunning, Date() < deadline {
            usleep(50_000)
        }
        if process.isRunning {
            kill(process.processIdentifier, SIGKILL)
        }
    }
}
