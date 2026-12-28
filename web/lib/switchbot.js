import { randomUUID, createHmac } from "node:crypto";

const API_BASE = "https://api.switch-bot.com/v1.1";

function buildAuthHeaders(token, secret) {
  const t = Date.now().toString();
  const nonce = randomUUID();
  const sign = createHmac("sha256", secret).update(token + t + nonce, "utf8").digest("base64");

  return {
    Authorization: token,
    sign,
    t,
    nonce,
    "Content-Type": "application/json; charset=utf8",
  };
}

// 旧・温湿度計（Meter）用の getMeterStatus は、室内データの取得元をCO2センサーに
// 一本化したため2026-08-21に削除した（復元が必要ならgit履歴を参照）。

// CO2センサー（MeterPro(CO2)）の現在値を取得する。戻り値: { temperature, humidity, co2 }
// APIのレスポンスではCO2濃度が大文字の "CO2" キーで返る（2026-08-17、実機で確認）。
export async function getCo2MeterStatus({ token, secret, deviceId }) {
  const res = await fetch(`${API_BASE}/devices/${deviceId}/status`, {
    method: "GET",
    headers: buildAuthHeaders(token, secret),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const body = await res.json();

  if (body.statusCode !== 100) {
    throw new Error(`SwitchBot APIエラー: ${JSON.stringify(body)}`);
  }

  return {
    temperature: body.body.temperature,
    humidity: body.body.humidity,
    co2: body.body.CO2,
  };
}

export const AC_MODE = { AUTO: 1, COOL: 2, DRY: 3, FAN: 4, HEAT: 5 };
export const AC_FAN_SPEED = { AUTO: 1, LOW: 2, MEDIUM: 3, HIGH: 4 };

const FAN_SPEED_LABELS = { 自動: AC_FAN_SPEED.AUTO, 弱風: AC_FAN_SPEED.LOW, 中風: AC_FAN_SPEED.MEDIUM, 強風: AC_FAN_SPEED.HIGH };

// src/logic.js の recommendedFanSpeed（日本語ラベル）をSwitchBot APIの数値に変換する
export function fanSpeedFromLabel(label) {
  return FAN_SPEED_LABELS[label] ?? AC_FAN_SPEED.AUTO;
}

// 安全設定（本人の明示的な指示）：暖房・自動モードでは絶対にエアコンを操作しない。
// バックエンド側 src/switchbotClient.js と同じガードをフロントエンド側にも重複して設ける。
const ALLOWED_AC_MODES = new Set([AC_MODE.COOL, AC_MODE.DRY]);

export async function sendAcCommand({
  token,
  secret,
  deviceId,
  temperature,
  mode = AC_MODE.COOL,
  fanSpeed = AC_FAN_SPEED.AUTO,
  power = "on",
}) {
  if (power === "on" && !ALLOWED_AC_MODES.has(mode)) {
    throw new Error("安全のため、このアプリからは冷房と除湿しか使えません。");
  }

  const parameter = `${Math.round(temperature)},${mode},${fanSpeed},${power}`;

  const res = await fetch(`${API_BASE}/devices/${deviceId}/commands`, {
    method: "POST",
    headers: buildAuthHeaders(token, secret),
    body: JSON.stringify({ command: "setAll", parameter, commandType: "command" }),
  });
  const body = await res.json();

  if (body.statusCode !== 100) {
    console.error(`SwitchBot APIエラー: ${JSON.stringify(body)}`);
    throw new Error("エアコンに送れませんでした。もう一度試すか、リモコンで操作してください。");
  }

  return body;
}
