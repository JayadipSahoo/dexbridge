import SwiftUI

struct MenuBarPopoverView: View {
    @EnvironmentObject private var coordinator: SessionCoordinator

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            StatusHeaderView()

            if let error = coordinator.lastError {
                ErrorBanner(message: error) { coordinator.dismissError() }
            }

            HStack(spacing: 10) {
                ForEach(BridgeMode.allCases) { mode in
                    ModeCard(mode: mode)
                }
            }

            VStack(alignment: .leading, spacing: 6) {
                Text("DeX Display")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
                Picker("DeX Display", selection: $coordinator.preset) {
                    ForEach(DisplayPreset.allCases) { preset in
                        Text(preset.label).tag(preset)
                    }
                }
                .pickerStyle(.segmented)
                .labelsHidden()
            }

            DropzoneCard()

            DiagnosticsDrawer()

            Divider()

            FooterControls()
        }
        .padding(16)
        .frame(width: 340)
        .background(.ultraThinMaterial)
    }
}

private struct ErrorBanner: View {
    let message: String
    let dismiss: () -> Void

    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            Image(systemName: "exclamationmark.octagon.fill")
                .foregroundStyle(.red)
            Text(message)
                .font(.caption)
                .fixedSize(horizontal: false, vertical: true)
                .textSelection(.enabled)
            Spacer(minLength: 0)
            Button(action: dismiss) {
                Image(systemName: "xmark")
                    .font(.caption2.weight(.bold))
            }
            .buttonStyle(.plain)
            .foregroundStyle(.secondary)
        }
        .padding(10)
        .background(Color.red.opacity(0.12), in: RoundedRectangle(cornerRadius: 10))
    }
}
