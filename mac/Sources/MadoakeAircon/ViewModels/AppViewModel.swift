import Foundation
import Combine
import AppKit

@MainActor
final class AppViewModel: ObservableObject {
    @Published var latest: LatestData?
    @Published var isLoggedIn: Bool = false
    @Published var isLoading: Bool = false
    @Published var errorMessage: String?
    @Published var actionResultMessage: String?
    // 翌日の暖房の段取り。冬の日（winter が true）のときだけ画面に出す（2026-11-11）
    @Published var heatingPlan: HeatingPlan?

    private let api = VercelAPIService.shared
    private var refreshTimer: Timer?

    init() {
        NotificationService.requestAuthorization()
        if let savedPassword = KeychainHelper.loadPassword() {
            Task { await login(password: savedPassword, save: false) }
        }
        startAutoRefresh()
        observeWake()
    }

    // スリープから復帰したらすぐ読み直す（10分おきのタイマーを待たずに、21時の暖房の段取りを拾うため。2026-11-11）
    private func observeWake() {
        NSWorkspace.shared.notificationCenter.addObserver(
            forName: NSWorkspace.didWakeNotification, object: nil, queue: .main
        ) { [weak self] _ in
            Task { @MainActor in await self?.refresh() }
        }
    }

    deinit {
        refreshTimer?.invalidate()
    }

    func startAutoRefresh() {
        refreshTimer?.invalidate()
        refreshTimer = Timer.scheduledTimer(withTimeInterval: 600, repeats: true) { [weak self] _ in
            Task { @MainActor in await self?.refresh() }
        }
    }

    func login(password: String, save: Bool = true) async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }

        do {
            try await api.login(password: password)
            isLoggedIn = true
            if save {
                KeychainHelper.savePassword(password)
            }
            await refresh()
        } catch {
            isLoggedIn = false
            errorMessage = (error as? VercelAPIError)?.errorDescription ?? error.localizedDescription
        }
    }

    func logout() {
        KeychainHelper.deletePassword()
        isLoggedIn = false
        latest = nil
    }

    func refresh() async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }

        do {
            let previousJudgment = latest?.judgment
            let previousHumidityNote = latest?.humidityNote
            let previousCo2Note = latest?.co2Note
            let previousOvercoolingWarning = latest?.overcoolingWarning
            let newLatest = try await api.fetchLatest()
            latest = newLatest
            NotificationService.notifyJudgmentChanged(from: previousJudgment, to: newLatest)
            NotificationService.notifyHumidityNoteChanged(from: previousHumidityNote, to: newLatest)
            NotificationService.notifyCo2NoteChanged(from: previousCo2Note, to: newLatest)
            NotificationService.notifyOvercoolingChanged(from: previousOvercoolingWarning, to: newLatest)
        } catch {
            errorMessage = (error as? VercelAPIError)?.errorDescription ?? error.localizedDescription
        }

        await checkHeatingPlan()
    }

    // 翌日の暖房の段取り。取れなくても画面のエラー表示には出さない（判定の表示とは独立した通知だけの機能のため）
    private func checkHeatingPlan() async {
        guard let plan = try? await api.fetchHeatingPlan() else { return }
        heatingPlan = plan
        NotificationService.notifyHeatingPlanIfNeeded(plan)
    }

    func executeAc(action: String) async {
        isLoading = true
        errorMessage = nil
        actionResultMessage = nil
        defer { isLoading = false }

        do {
            try await api.applyAc(action: action)
            actionResultMessage = "送りました。エアコンが動いているか、自分の目で確かめてください。"
            await refresh()
        } catch {
            errorMessage = (error as? VercelAPIError)?.errorDescription ?? error.localizedDescription
        }
    }
}
