import AcControls from "./AcControls";
import LogoutButton from "./LogoutButton";
import NotificationSubscribeButton from "./NotificationSubscribeButton";
import { staleMessage } from "../lib/stale";
import { levelBadge, levelText } from "../lib/levelClass";

export const dynamic = "force-dynamic";

const RAW_URL =
  "https://raw.githubusercontent.com/ktarotaro/madoake-aircon-app/data/data/latest.json";

const HEATING_PLAN_URL =
  "https://raw.githubusercontent.com/ktarotaro/madoake-aircon-app/main/data/heating-plan.json";

// 翌日の暖房の段取り（2026-11-11追加）。冬の日（winter が true）のときだけ表示する。取れなくても画面全体は出す
async function getHeatingPlan() {
  try {
    const res = await fetch(HEATING_PLAN_URL, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function getLatest() {
  const res = await fetch(RAW_URL, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

const modeLabelByJudgment = {
  "エアコン（冷房）": "冷房",
  "エアコン（除湿）": "除湿",
};

const feedbackClass = {
  ok: "text-success",
  warning: "text-warning",
  checking: "text-body-secondary",
};

export default async function Home() {
  const [latest, heatingPlan] = await Promise.all([getLatest(), getHeatingPlan()]);

  if (!latest) {
    return (
      <main className="container app-main py-4">
        <p>データを取得できませんでした。しばらくして再読み込みしてください。</p>
      </main>
    );
  }

  const {
    judgment,
    judgmentLabel,
    reason,
    recommendedTemperature,
    recommendedFanSpeed,
    humidityNote,
    indoor,
    outdoor,
    indoorDI,
    outdoorDI,
    indoorAH,
    outdoorAH,
    updatedAt,
    acFeedback,
    overcoolingWarning,
    co2Level,
    comfortLevel,
  } = latest;
  const stale = staleMessage(updatedAt);

  return (
    <main className="container app-main py-3">
      <h1 className="fs-6 fw-bold text-primary mb-3">窓開け／エアコン判断アプリ</h1>

      <section className="card mb-3">
        <div className="card-body">
          {stale && <p className="text-danger fw-bold mb-2">⚠ {stale}</p>}
          <p className="fs-2 fw-bold text-primary lh-sm mb-2">{judgmentLabel ?? judgment}</p>
          <p className="mb-2">{reason}</p>
          {(recommendedTemperature != null || recommendedFanSpeed != null) && (
            <dl className="row g-2 mb-0">
              {recommendedTemperature != null && (
                <div className="col-6">
                  <dt className="small fw-normal text-body-secondary">おすすめの設定温度</dt>
                  <dd className="fs-4 fw-bold mb-0">{recommendedTemperature}℃</dd>
                </div>
              )}
              {recommendedFanSpeed != null && (
                <div className="col-6">
                  <dt className="small fw-normal text-body-secondary">おすすめの風の強さ</dt>
                  <dd className="fs-4 fw-bold mb-0">{recommendedFanSpeed}</dd>
                </div>
              )}
            </dl>
          )}
          {humidityNote && <p className="text-warning mt-2 mb-0">⚠ {humidityNote}</p>}

          <AcControls
            judgment={judgment}
            recommendedTemperature={recommendedTemperature}
            recommendedFanSpeed={recommendedFanSpeed}
            modeLabel={modeLabelByJudgment[judgment]}
          />

          {acFeedback && (
            <p className={`mt-3 mb-0 ${feedbackClass[acFeedback.status] ?? "text-body"}`}>{acFeedback.message}</p>
          )}
          {overcoolingWarning && <p className="text-primary mt-2 mb-0">❄️ {overcoolingWarning}</p>}
        </div>
      </section>

      {heatingPlan?.winter && (
        <section className="card mb-3">
          <div className="card-body">
            <h2 className="fs-6 fw-bold text-primary mb-2">🔥 {heatingPlan.dateLabel}の暖房の使い方</h2>
            <p className="fw-bold mb-1">{heatingPlan.summary}</p>
            <p className="mb-0">{heatingPlan.body}</p>
          </div>
        </section>
      )}

      <section className="card mb-3">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-6">
              <h2 className="fs-6 fw-bold d-flex align-items-center flex-wrap gap-2 mb-2">
                室内
                {comfortLevel && <span className={levelBadge(comfortLevel.color)}>{comfortLevel.level}</span>}
              </h2>
              <p className="mb-0">気温 <strong className="fs-5">{indoor.temperature}℃</strong></p>
              <p className="mb-1">湿度 <strong className="fs-5">{indoor.humidity}%</strong></p>
              <p className="small text-body-secondary mb-0">不快指数: {indoorDI}</p>
              <p className="small text-body-secondary mb-0">空気中の水分: <span className="text-nowrap">{indoorAH} g/m³</span></p>
            </div>
            <div className="col-6">
              <h2 className="fs-6 fw-bold mb-2">屋外（札幌）</h2>
              <p className="mb-0">気温 <strong className="fs-5">{outdoor.temperature}℃</strong></p>
              <p className="mb-1">湿度 <strong className="fs-5">{outdoor.humidity}%</strong></p>
              <p className="small text-body-secondary mb-0">不快指数: {outdoorDI}</p>
              <p className="small text-body-secondary mb-0">空気中の水分: <span className="text-nowrap">{outdoorAH} g/m³</span></p>
            </div>
          </div>

          {indoor.co2 != null && (
            <div className="border-top mt-3 pt-3">
              <h2 className="fs-6 fw-bold mb-2">室内のCO2（二酸化炭素）</h2>
              <p className="d-flex align-items-center gap-2 mb-1">
                <strong className={`fs-5 ${levelText(co2Level?.color)}`}>{indoor.co2} ppm</strong>
                {co2Level && <span className={levelBadge(co2Level.color)}>{co2Level.level}</span>}
              </p>
              {co2Level && <p className="small text-body-secondary mb-0">{co2Level.description}</p>}
            </div>
          )}
        </div>
      </section>

      <section className="card mb-3">
        <div className="card-body small">
          <h2 className="fs-6 fw-bold mb-3">数字の見方</h2>
          <dl className="mb-0">
            <dt>不快指数（DI）</dt>
            <dd className="text-body-secondary mb-3">
              気温と湿度から計算した、蒸し暑さの目安です。数字が大きいほど蒸し暑く、70をこえると、窓を開けるかエアコンを使うことをおすすめします。
            </dd>
            <dt>空気中の水分（絶対湿度・AH）</dt>
            <dd className="text-body-secondary mb-3">
              空気1m³の中に、水が何gあるかを表します。湿度の%が同じでも、気温が低いほど水の量は少なくなります。
            </dd>
            <dt>「寒い」「快適」「暑い」の分け方</dt>
            <dd className="text-body-secondary mb-3">
              18℃未満は「寒い」、不快指数が75をこえると「暑い」、それ以外は「快適」です。エアコンは早めに70からおすすめするので、「快適」でも冷房や除湿が出ることがあります。
            </dd>
            <dt>CO2（二酸化炭素）の濃さ</dt>
            <dd className="text-body-secondary mb-0">
              部屋の空気が入れかわっているかの目安です。1000ppm以下は「良好」、1000をこえると「注意」、1400をこえると「要換気」（すぐに換気が必要）です。CO2センサーの説明書の区分に合わせています。
            </dd>
          </dl>
        </div>
      </section>

      <p className="small text-body-secondary">最終更新: {new Date(updatedAt).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}</p>

      <div className="d-flex align-items-center justify-content-between">
        <NotificationSubscribeButton />
        <LogoutButton />
      </div>
    </main>
  );
}
