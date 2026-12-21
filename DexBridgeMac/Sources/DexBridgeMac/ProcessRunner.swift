import Foundation

/// Runs short-lived helper commands (`adb connect`, `scrcpy --version`, …) with a hard timeout.
/// Arguments are always passed as an argv array; nothing is ever interpreted by a shell.
enum ProcessRunner {
    struct Output: Sendable {
        let status: Int32
        let stdout: String
        let stderr: String
        let timedOut: Bool

        var succeeded: Bool { status == 0 && !timedOut }
        var combined: String { [stdout, stderr].filter { !$0.isEmpty }.joined(separator: "\n") }
    }

    static func run(
        _ executable: URL,
        _ arguments: [String],
        timeout: TimeInterval,
        environment: [String: String]? = nil
    ) async throws -> Output {
        try await withCheckedThrowingContinuation { continuation in
            let process = Process()
            process.executableURL = executable
            process.arguments = arguments
            if let environment { process.environment = environment }
            process.standardInput = FileHandle.nullDevice

            let stdout = OutputBuffer(), stderr = OutputBuffer()
            let outPipe = Pipe(), errPipe = Pipe()
            process.standardOutput = outPipe
            process.standardError = errPipe
            stdout.attach(to: outPipe.fileHandleForReading)
            stderr.attach(to: errPipe.fileHandleForReading)

            let state = RunState()
            process.terminationHandler = { finished in
                // adb may fork a background server that inherits the pipes, so never wait for EOF;
                // a short grace period lets already-written output arrive.
                DispatchQueue.global().asyncAfter(deadline: .now() + 0.15) {
                    stdout.detach(outPipe.fileHandleForReading)
                    stderr.detach(errPipe.fileHandleForReading)
                    guard state.markResumed() else { return }
                    continuation.resume(returning: Output(
                        status: finished.terminationStatus,
                        stdout: stdout.string,
                        stderr: stderr.string,
                        timedOut: state.timedOut
                    ))
                }
            }

            do {
                try process.run()
            } catch {
                stdout.detach(outPipe.fileHandleForReading)
                stderr.detach(errPipe.fileHandleForReading)
                if state.markResumed() { continuation.resume(throwing: error) }
                return
            }

            DispatchQueue.global().asyncAfter(deadline: .now() + timeout) {
                guard process.isRunning else { return }
                state.markTimedOut()
                process.terminate()
                DispatchQueue.global().asyncAfter(deadline: .now() + 1) {
                    if process.isRunning { kill(process.processIdentifier, SIGKILL) }
                }
            }
        }
    }
}

final class OutputBuffer: @unchecked Sendable {
    private let lock = NSLock()
    private var data = Data()
    private let limit: Int

    init(limit: Int = 256 * 1024) {
        self.limit = limit
    }

    var string: String {
        lock.lock(); defer { lock.unlock() }
        return String(decoding: data, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
    }

    func attach(to handle: FileHandle) {
        handle.readabilityHandler = { [weak self] h in
            let chunk = h.availableData
            if chunk.isEmpty {
                h.readabilityHandler = nil
            } else {
                self?.append(chunk)
            }
        }
    }

    func detach(_ handle: FileHandle) {
        handle.readabilityHandler = nil
    }

    private func append(_ chunk: Data) {
        lock.lock(); defer { lock.unlock() }
        guard data.count < limit else { return }
        data.append(chunk.prefix(limit - data.count))
    }
}

private final class RunState: @unchecked Sendable {
    private let lock = NSLock()
    private var resumed = false
    private var didTimeOut = false

    var timedOut: Bool {
        lock.lock(); defer { lock.unlock() }
        return didTimeOut
    }

    func markTimedOut() {
        lock.lock(); didTimeOut = true; lock.unlock()
    }

    func markResumed() -> Bool {
        lock.lock(); defer { lock.unlock() }
        if resumed { return false }
        resumed = true
        return true
    }
}
