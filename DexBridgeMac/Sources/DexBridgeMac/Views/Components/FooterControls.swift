import SwiftUI

struct FooterControls: View {
    @EnvironmentObject private var coordinator: SessionCoordinator
    @EnvironmentObject private var privacy: ScreenSharePrivacyController

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Toggle("HW Decode", isOn: $coordinator.hardwareDecoding)
                .help("Turn off to pass --hwdec=disabled if the scrcpy window shows artifacts")

            VStack(alignment: .leading, spacing: 4) {
                Toggle("Hide from Screen Share", isOn: $privacy.hideFromScreenShare)
                Text(ScreenSharePrivacyController.limitationNote)
                    .font(.caption2)
                    .foregroundStyle(.tertiary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            HStack {
                Button("Disconnect") { coordinator.disconnect() }
                    .disabled(!coordinator.state.isBusy)
                Spacer()
                Button("Quit") { NSApp.terminate(nil) }
                    .keyboardShortcut("q")
            }
            .controlSize(.regular)
        }
        .toggleStyle(.switch)
        .controlSize(.small)
        .font(.callout)
    }
}
