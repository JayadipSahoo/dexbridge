import SwiftUI

struct StatusHeaderView: View {
    @EnvironmentObject private var coordinator: SessionCoordinator

    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: "laptopcomputer.and.iphone")
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 34, height: 34)
                .background(
                    LinearGradient(colors: [.blue, .indigo], startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 8)
                )

            VStack(alignment: .leading, spacing: 2) {
                Text(coordinator.hostName)
                    .font(.headline)
                    .lineLimit(1)
                HStack(spacing: 6) {
                    StatusDot(color: statusColor, pulsing: isPulsing)
                    Text(statusText)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
            }

            Spacer(minLength: 4)

            if let device = coordinator.state.activeDevice ?? coordinator.lastDevice {
                Text(device.host)
                    .font(.caption2.monospaced())
                    .padding(.horizontal, 7)
                    .padding(.vertical, 3)
                    .background(statusColor.opacity(0.15), in: Capsule())
                    .foregroundStyle(statusColor)
                    .help(device.name)
            }

            Button {
                coordinator.pinPopover.toggle()
            } label: {
                Image(systemName: coordinator.pinPopover ? "pin.fill" : "pin")
                    .font(.caption)
            }
            .buttonStyle(.plain)
            .foregroundStyle(coordinator.pinPopover ? Color.accentColor : .secondary)
            .help("Keep this panel open while dragging files from Finder")
        }
    }

    private var statusColor: Color {
        switch coordinator.state {
        case .connected: return .green
        case .advertising: return .blue
        case .connecting, .disconnecting: return .orange
        case .error: return .red
        case .idle: return .gray
        }
    }

    private var isPulsing: Bool {
        switch coordinator.state {
        case .advertising, .connecting, .disconnecting: return true
        default: return false
        }
    }

    private var statusText: String {
        switch coordinator.state {
        case .idle: return "Starting…"
        case .advertising: return "Waiting for \(coordinator.lastDevice?.name ?? "your phone")"
        case .connecting(let mode, let device): return "Connecting \(device.name) · \(mode.displayName)"
        case .connected(let mode, let device): return "\(device.name) · \(mode.displayName)"
        case .disconnecting: return "Disconnecting…"
        case .error: return "Error"
        }
    }
}

struct StatusDot: View {
    let color: Color
    let pulsing: Bool
    @State private var animate = false

    var body: some View {
        ZStack {
            if pulsing {
                Circle()
                    .fill(color.opacity(0.35))
                    .frame(width: 14, height: 14)
                    .scaleEffect(animate ? 1.0 : 0.4)
                    .opacity(animate ? 0 : 1)
            }
            Circle()
                .fill(color)
                .frame(width: 7, height: 7)
        }
        .frame(width: 14, height: 14)
        .onAppear { restart() }
        .onChange(of: pulsing) { _ in restart() }
    }

    private func restart() {
        animate = false
        guard pulsing else { return }
        withAnimation(.easeOut(duration: 1.4).repeatForever(autoreverses: false)) {
            animate = true
        }
    }
}
