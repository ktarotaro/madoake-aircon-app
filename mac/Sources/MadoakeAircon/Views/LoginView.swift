import SwiftUI

struct LoginView: View {
    @EnvironmentObject var viewModel: AppViewModel
    @State private var password: String = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("窓開け／エアコン判断アプリ")
                .font(.system(size: 16, weight: .bold))
                .foregroundColor(SystemStatusColor.primary)

            Text("パスワード")
                .font(.system(size: 14))
                .foregroundColor(SystemStatusColor.primary)

            SecureField("", text: $password)
                .textFieldStyle(.plain)
                .font(.system(size: 14))
                .foregroundColor(SystemStatusColor.primary)
                .padding(8)
                .background(RoundedRectangle(cornerRadius: 8).fill(Color.white))
                .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(SystemStatusColor.line, lineWidth: 1))
                .accessibilityLabel("パスワード")
                .onSubmit { submit() }

            Button("ログイン") { submit() }
                .buttonStyle(AppButtonStyle(filled: true))
                .disabled(password.isEmpty || viewModel.isLoading)

            if let error = viewModel.errorMessage {
                Text(error)
                    .foregroundColor(SystemStatusColor.error)
                    .font(.system(size: 13))
            }
        }
        .appCard()
        .padding(12)
        .frame(width: 300)
        .background(SystemStatusColor.tint)
    }

    private func submit() {
        guard !password.isEmpty else { return }
        Task { await viewModel.login(password: password) }
    }
}
