import SwiftUI

struct ModeCard: View {
    let mode: BridgeMode
    @EnvironmentObject private var coordinator: SessionCoordinator
    @State private var hovering = false

    var body: some View {
        Button {
            coordinator.reconnect(mode: mode)
        } label: {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Image(systemName: mode == .dex ? "macwindow.on.rectangle" : "iphone.gen3")
                        .font(.system(size: 20, weight: .medium))
                        .foregroundStyle(isActive ? Color.white : Color.accentColor)
                    Spacer()
                    if isActive {
                        Image(systemName: "checkmark.circle.fill")
                            .foregroundStyle(.white)
                    }
                }
                Text(mode.displayName)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(isActive ? Color.white : Color.primary)
                Text(subtitle)
                    .font(.caption2)
                    .foregroundStyle(isActive ? Color.white.opacity(0.85) : Color.secondary)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(12)
            .frame(maxWidth: .infinity, minHeight: 92, alignment: .topLeading)
            .background(background, in: RoundedRectangle(cornerRadius: 12))
            .overlay(
                RoundedRectangle(cornerRadius: 12)
                    .strokeBorder(Color.primary.opacity(isActive ? 0 : 0.08))
            )
            .scaleEffect(hovering && isEnabled ? 1.02 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.7), value: hovering)
        }
        .buttonStyle(.plain)
        .disabled(!isEnabled)
        .opacity(isEnabled || isActive ? 1 : 0.55)
        .onHover { hovering = $0 }
        .help(isEnabled ? "Reconnect to \(coordinator.lastDevice?.name ?? "phone") in \(mode.displayName)" : "")
    }

    private var isActive: Bool {
        coordinator.state.activeMode == mode
    }

    private var isEnabled: Bool {
        coordinator.lastDevice != nil && !coordinator.state.isBusy
    }

    private var background: AnyShapeStyle {
        isActive ? AnyShapeStyle(Color.accentColor.gradient) : AnyShapeStyle(Color.primary.opacity(hovering ? 0.08 : 0.04))
    }

    private var subtitle: String {
        if isActive, case .connecting = coordinator.state { return "Connecting…" }
        if isActive { return "Running" }
        if coordinator.lastDevice == nil { return "Tap the DexBridge notification on your phone to connect" }
        switch mode {
        case .dex: return "Desktop on a virtual \(coordinator.preset.label) display"
        case .mirror: return "Phone screen with audio & input"
        }
    }
}
