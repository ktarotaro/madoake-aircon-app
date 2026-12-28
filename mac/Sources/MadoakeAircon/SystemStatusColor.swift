import SwiftUI
import AppKit

// このアプリは背景を常に明るい色に固定しているため、
// 文字色も常に固定値（16進数）で指定する。SwiftUIのシステムカラー（.primary/.secondary/
// systemGreen等）やNSColorのDynamic Colorは、ダークモード時に明るい色として解決されて
// しまい、白背景の上で見えなくなる（2026-08-28に発覚：MenuBarExtra(.window)スタイルでは
// .preferredColorScheme(.light)の指定が効かないケースがあるため）。
// 色の値はWeb版の web/app/globals.css と同じ（2026-12-28）。文字は AAA（7:1以上）、枠線など文字以外は 3:1以上。
// かっこ内は白／薄い青の背景とのコントラスト比。
enum SystemStatusColor {
    static let primary = Color(hex: 0x000000) // 本文の文字
    static let secondary = Color(hex: 0x454B54) // 補助の文字（8.80／7.79）
    static let success = Color(hex: 0x0B5D2A) // 8.04／7.11
    static let warning = Color(hex: 0x7A4300) // 7.98／7.07
    static let error = Color(hex: 0x96190F) // 8.60／7.61

    static let brand = Color(hex: 0x004A9F) // プライマリーカラー（8.47／7.50）
    static let brandPressed = Color(hex: 0x003C82) // 押したとき（白文字と10.67）
    static let brandBorder = Color(hex: 0x3B82D6) // セカンダリーカラー。枠線専用で文字には使わない（3.93／3.48）
    static let tint = Color(hex: 0xEAF2FB) // 画面の背景
    static let line = Color(hex: 0x71839B) // カードの枠・区切り線（3.87／3.43）
}

// 塗りつぶしの主ボタンと、枠だけの副ボタン。システムのボタンスタイルはダークモードで
// 背景や枠が消えるため、固定色で自前描画する（2026-08-28に実機で発覚）。
struct AppButtonStyle: ButtonStyle {
    var filled = false
    var compact = false
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        let pressed = configuration.isPressed
        let background = filled || pressed ? (pressed ? SystemStatusColor.brandPressed : SystemStatusColor.brand) : Color.white
        configuration.label
            .font(.system(size: compact ? 12 : 14, weight: compact ? .regular : .bold))
            .foregroundColor(filled || pressed ? .white : SystemStatusColor.brand)
            .padding(.horizontal, compact ? 10 : 12)
            .frame(maxWidth: compact ? nil : .infinity, minHeight: compact ? 28 : 40)
            .background(RoundedRectangle(cornerRadius: 8).fill(background))
            .overlay(
                RoundedRectangle(cornerRadius: 8)
                    .strokeBorder(filled ? Color.clear : SystemStatusColor.brandBorder, lineWidth: compact ? 1 : 2)
            )
            .contentShape(RoundedRectangle(cornerRadius: 8))
            .opacity(isEnabled ? 1 : 0.65)
    }
}

// 標準のスイッチは、ダークモードや前面でないときに背景へ溶けて見えなくなるため、固定色で描く
struct AppSwitchStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        Button { configuration.isOn.toggle() } label: {
            HStack {
                configuration.label
                Spacer()
                Capsule()
                    .fill(configuration.isOn ? SystemStatusColor.brand : Color.white)
                    .overlay(Capsule().strokeBorder(configuration.isOn ? SystemStatusColor.brand : SystemStatusColor.line, lineWidth: 2))
                    .overlay(alignment: configuration.isOn ? .trailing : .leading) {
                        Circle().fill(configuration.isOn ? Color.white : SystemStatusColor.line).padding(4)
                    }
                    .frame(width: 40, height: 22)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityRepresentation {
            Toggle(isOn: configuration.$isOn) { configuration.label }
        }
    }
}

extension View {
    // Web版と同じ白いカード
    func appCard() -> some View {
        padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 12).fill(Color.white))
            .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(SystemStatusColor.line, lineWidth: 1))
    }
}

extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }
}
