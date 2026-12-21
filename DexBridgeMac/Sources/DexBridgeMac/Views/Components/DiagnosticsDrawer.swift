import SwiftUI

struct DiagnosticsDrawer: View {
    @EnvironmentObject private var coordinator: SessionCoordinator
    @EnvironmentObject private var scrcpy: ScrcpyManager
    @State private var expanded = false

    var body: some View {
        DisclosureGroup(isExpanded: $expanded) {
            VStack(alignment: .leading, spacing: 6) {
                row("adb", scrcpy.toolchain.adbVersion ?? (scrcpy.toolchain.probed ? "Not found" : "…"))
                row("scrcpy", scrcpy.toolchain.scrcpyVersion.map { "v\($0)" } ?? (scrcpy.toolchain.probed ? "Not found" : "…"))
                row("Listener", coordinator.listenerStatus.label)
                row("Service", "\(BridgeProtocol.serviceType) :\(BridgeProtocol.port)")
                if let line = scrcpy.lastStderrLine {
                    row("Last log", line)
                }

                ForEach(scrcpy.toolchain.warnings + scrcpy.launchWarnings, id: \.self) { warning in
                    Label(warning, systemImage: "exclamationmark.triangle.fill")
                        .font(.caption2)
                        .foregroundStyle(.orange)
                        .fixedSize(horizontal: false, vertical: true)
                }

                Button("Re-check tools") {
                    Task { await scrcpy.reprobe() }
                }
                .controlSize(.small)
            }
            .padding(.top, 6)
        } label: {
            HStack(spacing: 6) {
                Text("Diagnostics")
                    .font(.caption.weight(.semibold))
                if !scrcpy.toolchain.warnings.isEmpty {
                    Image(systemName: "exclamationmark.triangle.fill")
                        .font(.caption2)
                        .foregroundStyle(.orange)
                }
            }
        }
    }

    private func row(_ title: String, _ value: String) -> some View {
        HStack(alignment: .top) {
            Text(title)
                .font(.caption2)
                .foregroundStyle(.secondary)
                .frame(width: 58, alignment: .leading)
            Text(value)
                .font(.caption2.monospaced())
                .textSelection(.enabled)
                .lineLimit(3)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}
