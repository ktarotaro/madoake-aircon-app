import Foundation
import UserNotifications
import AppKit

enum NotificationService {
    static func sendTest() {
        send(title: "テスト通知", body: "これはテスト通知です。届いていれば通知設定は正常です。")
    }

    // LSUIElement（Dockアイコンなし）アプリはバックグラウンド状態のままだと
    // システムが通知許可の同意ダイアログ・通知設定一覧への登録を正しく行わないことがあるため、
    // リクエスト中だけ一時的に通常アプリ扱いにして前面化する（2026-08-03、通知が届かない不具合の対策）。
    static func requestAuthorization() {
        NSApp.setActivationPolicy(.regular)
        NSApp.activate(ignoringOtherApps: true)
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in
            DispatchQueue.main.async {
                NSApp.setActivationPolicy(.accessory)
            }
        }
    }

    // 見出し（judgmentLabel）が変わったか。見出しが無い古いデータと比べるときは false（Web版と同じ）
    private static func headlineChanged(from previous: LatestData?, to current: LatestData) -> Bool {
        guard let old = previous?.judgmentLabel, let new = current.judgmentLabel else { return false }
        return old != new
    }

    static func notifyJudgmentChanged(from previous: LatestData?, to current: LatestData) {
        guard let previous, previous.judgment != current.judgment || headlineChanged(from: previous, to: current) else { return }
        send(title: "判定が変わりました: \(current.displayJudgment)", body: current.reason)
    }

    // 乾燥注意（humidityNote）の有無が変わったときに通知する（判定＝judgmentとは独立した項目のため別枠で監視）
    static func notifyHumidityNoteChanged(from previous: String?, to current: LatestData) {
        guard previous != current.humidityNote else { return }

        if let note = current.humidityNote {
            send(title: "乾燥注意", body: note)
        } else if previous != nil {
            send(title: "乾燥注意は解消しました", body: "部屋の湿度が40%以上に戻りました。")
        }
    }

    // CO2通知（co2Note）の有無が変わったときに通知する（2026-08-19、CO2センサー導入）
    // 見出しが変わった通知で換気のことも伝わるので、そのときは同じ内容を2回送らない
    static func notifyCo2NoteChanged(from previous: LatestData?, to current: LatestData) {
        guard previous?.co2Note != current.co2Note, !headlineChanged(from: previous, to: current) else { return }

        if let note = current.co2Note {
            send(title: "換気してください", body: note)
        } else if previous?.co2Note != nil {
            send(title: "換気はもう十分です", body: "部屋のCO2が1000ppm以下に戻りました。")
        }
    }

    // 冷えすぎ警告（overcoolingWarning）が新たに出たときのみ通知する（解消時は通知しない。Web版と同じ非対称設計）
    static func notifyOvercoolingChanged(from previous: String?, to current: LatestData) {
        guard previous != current.overcoolingWarning, let warning = current.overcoolingWarning else { return }
        send(title: "冷えすぎ注意", body: warning)
    }

    // 翌日の暖房の段取り（2026-11-11追加）。同じ段取りは1回だけ、期限（本番は当日22時）までに見つけたときだけ通知する。
    // 21時にスリープ中・未起動だった場合は、期限内に復帰・起動すればそのときに届き、期限を過ぎたら届かない（iPhoneには届いている）。
    // 21時に予約する方式（UNCalendarNotificationTrigger）は、スリープ中に時刻を過ぎたときの挙動がAppleの資料に無いため使わない。
    private static let lastHeatingPlanIdKey = "lastNotifiedHeatingPlanId"

    static func notifyHeatingPlanIfNeeded(_ plan: HeatingPlan, now: Date = Date()) {
        let defaults = UserDefaults.standard
        guard defaults.string(forKey: lastHeatingPlanIdKey) != plan.id else { return }
        defaults.set(plan.id, forKey: lastHeatingPlanIdKey)

        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        // 冬でない日（明日の最低気温が3℃より高い日）は、サーバーが notify=false にしてくる
        guard plan.notify != false else { return }
        guard let deadline = formatter.date(from: plan.notifyUntil), now < deadline else { return }
        send(title: plan.title, body: plan.body)
    }

    private static func send(title: String, body: String) {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default

        let request = UNNotificationRequest(
            identifier: UUID().uuidString,
            content: content,
            trigger: nil
        )
        UNUserNotificationCenter.current().add(request)
    }
}
