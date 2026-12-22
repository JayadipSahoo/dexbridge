import SwiftUI
import UniformTypeIdentifiers

struct DropzoneCard: View {
    @EnvironmentObject private var fileDrop: FileDropManager
    @EnvironmentObject private var coordinator: SessionCoordinator
    @State private var targeted = false

    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: targeted ? "arrow.down.doc.fill" : "arrow.down.doc")
                .font(.system(size: 22, weight: .medium))
                .foregroundStyle(targeted ? Color.accentColor : .secondary)
            Text(prompt)
                .font(.caption.weight(.medium))
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)

            if let item = fileDrop.lastItem {
                HStack(spacing: 6) {
                    TransferBadge(state: item.state)
                    Text(item.fileName)
                        .font(.caption2)
                        .lineLimit(1)
                        .truncationMode(.middle)
                    Spacer(minLength: 0)
                    Text(item.state.label)
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
                .padding(.horizontal, 4)
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity)
        .background(
            RoundedRectangle(cornerRadius: 12)
                .fill(Color.accentColor.opacity(targeted ? 0.12 : 0.0))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .strokeBorder(style: StrokeStyle(lineWidth: 1.5, dash: [6, 4]))
                .foregroundStyle(targeted ? Color.accentColor : Color.secondary.opacity(0.5))
        )
        .scaleEffect(targeted ? 1.03 : 1)
        .animation(.spring(response: 0.25, dampingFraction: 0.7), value: targeted)
        .onDrop(of: [.fileURL], isTargeted: $targeted) { providers in
            loadURLs(from: providers)
            return !providers.isEmpty
        }
    }

    private var prompt: String {
        if fileDrop.isBusy { return "Sending to /sdcard/Download…" }
        if coordinator.lastDevice == nil { return "Drop files here once your phone is connected" }
        return "Drop files to send to \(coordinator.lastDevice?.name ?? "phone")"
    }

    private func loadURLs(from providers: [NSItemProvider]) {
        let group = DispatchGroup()
        let collected = URLCollector()
        for provider in providers {
            group.enter()
            _ = provider.loadObject(ofClass: URL.self) { url, _ in
                if let url, url.isFileURL { collected.append(url) }
                group.leave()
            }
        }
        group.notify(queue: .main) {
            let urls = collected.urls
            guard !urls.isEmpty else { return }
            MainActor.assumeIsolated { fileDrop.enqueue(urls) }
        }
    }
}

private final class URLCollector: @unchecked Sendable {
    private let lock = NSLock()
    private var storage: [URL] = []

    var urls: [URL] {
        lock.lock(); defer { lock.unlock() }
        return storage
    }

    func append(_ url: URL) {
        lock.lock(); storage.append(url); lock.unlock()
    }
}

struct TransferBadge: View {
    let state: TransferState

    var body: some View {
        switch state {
        case .queued:
            Image(systemName: "clock").foregroundStyle(.secondary)
        case .transferring:
            ProgressView().controlSize(.mini)
        case .verified:
            Image(systemName: "checkmark.seal.fill").foregroundStyle(.green)
        case .failed:
            Image(systemName: "xmark.octagon.fill").foregroundStyle(.red)
        }
    }
}
