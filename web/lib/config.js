// 秘匿情報ではない設定値（バックエンド側 src/config.js と同じ値）
export const config = {
  githubOwner: "ktarotaro",
  githubRepo: "madoake-aircon-app",
  githubBranch: "main",
  // 15分ごとに更新する latest.json だけは専用のブランチに置く（mainに書くと、そのたびにWeb版が作り直され、
  // Vercel無料プランの1日100回の上限に近づくため。2026-12-28）
  dataBranch: "data",
  latestJsonPath: "data/latest.json",
  staleAfterMinutes: 60, // これより古い数字は、画面で知らせる
  switchbotCo2DeviceId: "B0E9FEF961E6", // 室内の気温・湿度・CO2（src/config.js と同じ値）
  amedasStationId: "14163", // 気象庁アメダス：札幌
  alpha: 2.0, // 絶対湿度の許容差分
  acLastCommandPath: "data/ac-last-command.json",
  pushSubscriptionsPath: "data/push-subscriptions.json",
  switchbotAcDeviceId: "02-202612272226-79549045",
  heatingPlanPath: "data/heating-plan.json",
  vapidSubject: "mailto:koutaro.miyamoto@gmail.com",

  // 翌日の暖房の段取り（2026-11-11追加）。根拠はVaultの projects/home-energy/home-energy.md「予報別の運用」
  jmaForecastUrl: "https://www.jma.go.jp/bosai/forecast/data/forecast/016000.json", // 石狩・空知・後志地方
  jmaTempPointCode: "14163", // 気温の予報地点：札幌（アメダスと同じ地点）
  heatingThresholds: {
    veryColdMax: 0, // 最高がこれ未満なら真冬日 → 蓄熱「強め」
    coldMin: -5, // 最低がこれ以下なら → 蓄熱「中くらい」
    mildMax: 5, // 最高がこれ未満なら → 蓄熱「弱め」。以上なら「切る〜最小」
    notifyMin: 3, // 最低がこれ以下の日だけ通知し、アプリに段取りを表示する（冬だけ。2026-11-11 本人決定）
  },
  vapidPublicKey: "BC3yh0p2RQrrb6CL7TKJ2DuJ9WFobZnt-hfL8GVnjuQRDGOX_SJwjOduyGJHqJzKHr8JJol-uU4t-ELjplBVRxs",
};
