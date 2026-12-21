import CryptoKit
import Foundation
import os

enum TransferState: Equatable {
    case queued
    case transferring
    case verified
    case failed(String)

    var label: String {
        switch self {
        case .queued: return "Queued"
        case .transferring: return "Transferring…"
        case .verified: return "Verified"
        case .failed(let reason): return reason
        }
    }
}

struct TransferItem: Identifiable, Equatable {
    let id = UUID()
    let fileName: String
    let byteCount: Int64
    var state: TransferState = .queued
}

struct PushTarget {
    let adb: URL
    let serial: String
    let environment: [String: String]
}

/// Pushes dropped files to `/sdcard/Download/` one at a time and verifies each with SHA-256.
@MainActor
final class FileDropManager: ObservableObject {
    @Published private(set) var items: [TransferItem] = []

    /// Supplied by the session coordinator: returns an adb target for the paired phone (connecting if needed).
    var resolveTarget: (() async throws -> PushTarget)?

    static let remoteDirectory = "/sdcard/Download"
    private static let maxHistory = 6

    private let log = Logger(subsystem: "com.local.dexbridge.mac", category: "FileDrop")
    private var pending: [(id: UUID, url: URL)] = []
    private var worker: Task<Void, Never>?

    var lastItem: TransferItem? { items.last }
    var isBusy: Bool { worker != nil }

    func enqueue(_ urls: [URL]) {
        for url in urls {
            let values = try? url.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey])
            var item = TransferItem(fileName: url.lastPathComponent, byteCount: Int64(values?.fileSize ?? 0))
            if values?.isRegularFile != true {
                item.state = .failed("Folders aren't supported")
                append(item)
                continue
            }
            append(item)
            pending.append((item.id, url))
        }
        startWorkerIfNeeded()
    }

    private func append(_ item: TransferItem) {
        items.append(item)
        if items.count > Self.maxHistory {
            items.removeFirst(items.count - Self.maxHistory)
        }
    }

    private func update(_ id: UUID, _ state: TransferState) {
        guard let index = items.firstIndex(where: { $0.id == id }) else { return }
        items[index].state = state
    }

    private func startWorkerIfNeeded() {
        guard worker == nil, !pending.isEmpty else { return }
        worker = Task { [weak self] in
            while let self, !self.pending.isEmpty {
                let next = self.pending.removeFirst()
                await self.transfer(next.id, next.url)
            }
            self?.worker = nil
        }
    }

    private func transfer(_ id: UUID, _ url: URL) async {
        update(id, .transferring)
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }

        do {
            guard let resolveTarget else { throw DropError.noDevice }
            let target = try await resolveTarget()
            let remoteName = try Self.remoteFileName(for: url)
            let remotePath = "\(Self.remoteDirectory)/\(remoteName)"

            async let localHash = Self.sha256(of: url)

            let push = try await ProcessRunner.run(
                target.adb, ["-s", target.serial, "push", url.path, remotePath],
                timeout: 600, environment: target.environment
            )
            guard push.succeeded else {
                throw DropError.pushFailed(push.timedOut ? "timed out" : Self.lastLine(push.combined))
            }

            let remote = try await ProcessRunner.run(
                target.adb, ["-s", target.serial, "shell", "sha256sum \(Self.shellQuote(remotePath))"],
                timeout: 120, environment: target.environment
            )
            let remoteHash = remote.stdout.split(separator: " ").first.map(String.init)?.lowercased()
            let expected = try await localHash
            guard remote.succeeded, remoteHash == expected else {
                throw DropError.checksumMismatch
            }
            log.info("Verified transfer of \(remoteName, privacy: .private)")
            update(id, .verified)
        } catch {
            update(id, .failed((error as? LocalizedError)?.errorDescription ?? error.localizedDescription))
        }
    }

    // MARK: Helpers

    enum DropError: LocalizedError {
        case noDevice
        case invalidName
        case pushFailed(String)
        case checksumMismatch

        var errorDescription: String? {
            switch self {
            case .noDevice: return "No phone paired yet"
            case .invalidName: return "Unsupported file name"
            case .pushFailed(let detail): return "Push failed: \(detail)"
            case .checksumMismatch: return "SHA-256 mismatch"
            }
        }
    }

    static func remoteFileName(for url: URL) throws -> String {
        let name = url.lastPathComponent.unicodeScalars
            .filter { !CharacterSet.controlCharacters.contains($0) }
            .map(String.init).joined()
        guard !name.isEmpty, name != ".", name != "..", !name.contains("/") else {
            throw DropError.invalidName
        }
        return name
    }

    /// `adb shell` joins its arguments into a device-side shell command, so the path must be quoted.
    static func shellQuote(_ value: String) -> String {
        "'" + value.replacingOccurrences(of: "'", with: "'\\''") + "'"
    }

    private static func lastLine(_ text: String) -> String {
        text.split(separator: "\n").last.map(String.init) ?? "unknown error"
    }

    static func sha256(of url: URL) async throws -> String {
        try await Task.detached(priority: .utility) {
            let handle = try FileHandle(forReadingFrom: url)
            defer { try? handle.close() }
            var hasher = SHA256()
            while let chunk = try handle.read(upToCount: 1 << 20), !chunk.isEmpty {
                hasher.update(data: chunk)
            }
            return hasher.finalize().map { String(format: "%02x", $0) }.joined()
        }.value
    }
}
