import SwiftUI
import AppKit

struct ContentView: View {
    @EnvironmentObject var viewModel: AppViewModel
    @State private var pendingAction: PendingAction?
    @State private var launchAtLogin: Bool = LoginItemService.isEnabled

    private var launchAtLoginBinding: Binding<Bool> {
        Binding(
            get: { launchAtLogin },
            set: { newValue in
                launchAtLogin = newValue
                LoginItemService.setEnabled(newValue)
            }
        )
    }

    enum PendingAction: Identifiable {
        case on
        case off
        var id: String { self == .on ? "on" : "off" }
    }

    var body: some View {
        Group {
            if !viewModel.isLoggedIn {
                LoginView()
            } else if let latest = viewModel.latest {
                dashboard(latest)
            } else if viewModel.isLoading {
                Text("読み込み中…")
                    .font(.system(size: 14))
                    .foregroundColor(SystemStatusColor.primary)
                    .padding(24)
                    .frame(width: 320)
                    .background(SystemStatusColor.tint)
            } else {
                VStack(spacing: 12) {
                    Text(viewModel.errorMessage ?? "データがありません")
                        .font(.system(size: 14))
                        .foregroundColor(SystemStatusColor.primary)
                    Button("再読み込み") { Task { await viewModel.refresh() } }
                        .buttonStyle(AppButtonStyle())
                }
                .padding(16)
                .frame(width: 320)
                .background(SystemStatusColor.tint)
            }
        }
    }

    // MenuBarExtra(.window)内では.confirmationDialog/.alertが正しく閉じないことがあるため、
    // システムのモーダルではなく画面内に直接確認UIを表示する方式にしている。
    @ViewBuilder
    private func confirmationRow(_ latest: LatestData) -> some View {
        if let action = pendingAction {
            VStack(alignment: .leading, spacing: 8) {
                text(confirmationTitle(action, latest), size: 14)
                HStack(spacing: 8) {
                    Button(action == .on ? "エアコンをつける" : "エアコンを消す") {
                        Task { await viewModel.executeAc(action: action == .on ? "on" : "off") }
                        pendingAction = nil
                    }
                    .buttonStyle(AppButtonStyle(filled: true))
                    Button("キャンセル") { pendingAction = nil }
                        .buttonStyle(AppButtonStyle())
                }
            }
            .padding(10)
            .background(RoundedRectangle(cornerRadius: 8).fill(SystemStatusColor.tint))
        }
    }

    private func confirmationTitle(_ action: PendingAction, _ latest: LatestData) -> String {
        if action == .off {
            return "エアコンを消します。よろしいですか？"
        }
        let temp = latest.recommendedTemperature.map { "\($0)℃" } ?? ""
        let fanSpeed = latest.recommendedFanSpeed ?? "自動"
        return "\(latest.modeLabel ?? "")・\(temp)・\(fanSpeed) でエアコンをつけます。よろしいですか？"
    }

    // 文字は必ず固定色で出す（色の指定が無いと、ダークモードで背景に同化して見えなくなるため）
    private func text(_ value: String, size: CGFloat = 13, bold: Bool = false, color: Color = SystemStatusColor.primary) -> some View {
        Text(value)
            .font(.system(size: size, weight: bold ? .bold : .regular))
            .foregroundColor(color)
            .fixedSize(horizontal: false, vertical: true)
    }

    private func badge(_ label: String, _ color: String?) -> some View {
        Text(label)
            .font(.system(size: 11, weight: .bold))
            .foregroundColor(.white)
            .padding(.horizontal, 6)
            .padding(.vertical, 2)
            .background(RoundedRectangle(cornerRadius: 5).fill(levelColor(color)))
    }

    private var divider: some View {
        Rectangle().fill(SystemStatusColor.line).frame(height: 1)
    }

    private func dashboard(_ latest: LatestData) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            text("窓開け／エアコン判断アプリ", size: 14, bold: true, color: SystemStatusColor.brand)
                .padding(.horizontal, 12)

            ScrollView {
                VStack(alignment: .leading, spacing: 10) {
                    judgmentCard(latest)
                    if let plan = viewModel.heatingPlan, plan.winter == true {
                        heatingPlanCard(plan)
                    }
                    readingsCard(latest)
                    guideCard
                    text("最終更新: \(formattedDate(latest.updatedAtDate))", size: 12, color: SystemStatusColor.secondary)
                }
                .padding(.horizontal, 12)
            }

            footer
        }
        .padding(.vertical, 12)
        .frame(width: 380, height: 640)
        .background(SystemStatusColor.tint)
    }

    private func judgmentCard(_ latest: LatestData) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            if let stale = latest.staleMessage() {
                text("⚠ \(stale)", size: 14, bold: true, color: SystemStatusColor.error)
            }
            text(latest.displayJudgment, size: 24, bold: true, color: SystemStatusColor.brand)
            text(latest.reason, size: 14)

            if latest.recommendedTemperature != nil || latest.recommendedFanSpeed != nil {
                HStack(alignment: .top, spacing: 12) {
                    if let temp = latest.recommendedTemperature {
                        recommendation("おすすめの設定温度", "\(temp.formatted(.number.precision(.fractionLength(0...1))))℃")
                    }
                    if let fanSpeed = latest.recommendedFanSpeed {
                        recommendation("おすすめの風の強さ", fanSpeed)
                    }
                }
            }

            if let note = latest.humidityNote {
                text("⚠ \(note)", size: 14, color: SystemStatusColor.warning)
            }

            VStack(spacing: 8) {
                if latest.isAcExecutable {
                    Button("この設定でエアコンをつける") { pendingAction = .on }
                        .buttonStyle(AppButtonStyle(filled: true))
                }
                Button("エアコンを消す") { pendingAction = .off }
                    .buttonStyle(AppButtonStyle())
            }
            .disabled(viewModel.isLoading || pendingAction != nil)
            .padding(.top, 4)

            confirmationRow(latest)

            if let result = viewModel.actionResultMessage {
                text(result, color: SystemStatusColor.success)
            }
            if let error = viewModel.errorMessage {
                text(error, color: SystemStatusColor.error)
            }
            if let feedback = latest.acFeedback {
                text(feedback.message, color: feedbackColor(feedback.status))
            }
            if let warning = latest.overcoolingWarning {
                text("❄️ \(warning)", color: SystemStatusColor.brand)
            }
        }
        .appCard()
    }

    private func recommendation(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            text(label, size: 12, color: SystemStatusColor.secondary)
            text(value, size: 20, bold: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    // 翌日の暖房の使い方（2026-11-11追加。冬の日だけ）
    private func heatingPlanCard(_ plan: HeatingPlan) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            text("🔥 \(plan.dateLabel ?? "")の暖房の使い方", size: 14, bold: true, color: SystemStatusColor.brand)
            text(plan.summary ?? "", size: 14, bold: true)
            text(plan.body, size: 14)
        }
        .appCard()
    }

    private func readingsCard(_ latest: LatestData) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 12) {
                readingColumn(title: "室内", temperature: latest.indoor.temperature, humidity: latest.indoor.humidity, di: latest.indoorDI, ah: latest.indoorAH, comfortLevel: latest.comfortLevel)
                readingColumn(title: "屋外（札幌）", temperature: latest.outdoor.temperature, humidity: latest.outdoor.humidity, di: latest.outdoorDI, ah: latest.outdoorAH, comfortLevel: nil)
            }
            if let co2 = latest.indoor.co2 {
                divider
                co2Section(co2: co2, level: latest.co2Level)
            }
        }
        .appCard()
    }

    private var guideCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            text("数字の見方", size: 14, bold: true)
            guide("不快指数（DI）", "蒸し暑さの目安です。大きいほど蒸し暑く、70をこえると、窓を開けるかエアコンを使うことをおすすめします。")
            guide("空気中の水分（絶対湿度・AH）", "空気1m³の中に、水が何gあるかを表します。")
            guide("「寒い」「快適」「暑い」の分け方", "18℃未満は「寒い」、不快指数が75をこえると「暑い」、それ以外は「快適」です。")
            guide("CO2（二酸化炭素）の濃さ", "1000ppm以下は「良好」、1000をこえると「注意」、1400をこえると「要換気」（すぐに換気が必要）です。")
        }
        .appCard()
    }

    private func guide(_ title: String, _ body: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            text(title, size: 12, bold: true)
            text(body, size: 12, color: SystemStatusColor.secondary)
        }
    }

    // 管理系ボタン＋トグル
    private var footer: some View {
        VStack(spacing: 8) {
            divider
            Toggle(isOn: launchAtLoginBinding) { text("Macにログインしたら自動で開く") }
                .toggleStyle(AppSwitchStyle())
            .padding(.horizontal, 12)

            HStack(spacing: 8) {
                Button("再読み込み") { Task { await viewModel.refresh() } }
                    .buttonStyle(AppButtonStyle(compact: true))
                Button("通知を試す") { NotificationService.sendTest() }
                    .buttonStyle(AppButtonStyle(compact: true))
                Spacer()
                Menu {
                    Button("ログアウト") { viewModel.logout() }
                    Divider()
                    Button("終了") { NSApp.terminate(nil) }
                } label: {
                    Text("≡")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundColor(SystemStatusColor.brand)
                        .accessibilityLabel("メニュー")
                }
                .menuStyle(.borderlessButton)
                .menuIndicator(.hidden)
                .frame(width: 40)
            }
            .padding(.horizontal, 12)
        }
    }

    // CO2濃度の実測値と、区分・影響の説明を表示する（2026-08-20追加）。
    // 区分の色はCO2センサー本体のLED（緑/黄/赤）に合わせ、白背景で読める濃さにしている（黄はwarningで代用）。
    private func co2Section(co2: Int, level: LatestData.Co2Level?) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            text("室内のCO2（二酸化炭素）", size: 14, bold: true)
            HStack(spacing: 8) {
                text("\(co2) ppm", size: 18, bold: true, color: levelColor(level?.color))
                if let level { badge(level.level, level.color) }
            }
            if let level {
                text(level.description, color: SystemStatusColor.secondary)
            }
        }
    }

    private func levelColor(_ color: String?) -> Color {
        switch color {
        case "green": return SystemStatusColor.success
        case "yellow": return SystemStatusColor.warning
        case "red": return SystemStatusColor.error
        default: return SystemStatusColor.secondary
        }
    }

    // 室内外の実測値の列。comfortLevelを渡した場合のみ快適さバッジを表示する（2026-08-21追加、室内のみ）。
    private func readingColumn(title: String, temperature: Double, humidity: Double, di: Double, ah: Double, comfortLevel: LatestData.ComfortLevel?) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 6) {
                text(title, size: 14, bold: true)
                if let comfortLevel { badge(comfortLevel.level, comfortLevel.color) }
            }
            reading("気温", String(format: "%.1f℃", temperature))
            reading("湿度", String(format: "%.0f%%", humidity))
            text(String(format: "不快指数: %.1f", di), size: 12, color: SystemStatusColor.secondary)
            text(String(format: "空気中の水分: %.1f g/m³", ah), size: 12, color: SystemStatusColor.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func reading(_ label: String, _ value: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
            text(label, size: 14)
            text(value, size: 18, bold: true)
        }
    }

    private func feedbackColor(_ status: String) -> Color {
        switch status {
        case "ok": return SystemStatusColor.success
        case "warning": return SystemStatusColor.warning
        default: return SystemStatusColor.secondary
        }
    }

    private func formattedDate(_ date: Date?) -> String {
        guard let date else { return "-" }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "ja_JP")
        formatter.dateFormat = "yyyy/M/d HH:mm:ss"
        return formatter.string(from: date)
    }
}
