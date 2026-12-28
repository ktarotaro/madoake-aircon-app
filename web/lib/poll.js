import { decide } from "./logic.js";
import { evaluateAcFeedback, evaluateOvercooling } from "./acFeedback.js";
import { buildNotificationMessages } from "./notifications.js";

const MIN_INTERVAL_MS = 2 * 60 * 1000; // Vercelが同じ回を二重に呼ぶことがあるため、直後の2回目は何もしない
const RETRY_WAITS_MS = [3000, 10000];

// 読めなかったときは、少し待って読み直す（1回の失敗でその回をあきらめない）
export async function withRetry(name, read, { waits = RETRY_WAITS_MS, sleep = defaultSleep } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await read();
    } catch (err) {
      console.error(`${name}を読めませんでした（${attempt + 1}回目）: ${err.message}`);
      if (attempt >= waits.length) throw new Error(`${name}を読めませんでした: ${err.message}`);
      await sleep(waits[attempt]);
    }
  }
}

function requireNumbers(reading, keys) {
  for (const key of keys) {
    if (typeof reading[key] !== "number") throw new Error(`${key} の値が空です`);
  }
  return reading;
}

// 部屋と外を読み、判定して保存し、変化があれば通知する。エアコンの操作は一切しない。
// store: { readLatest, writeLatest, readCommand, readSubscriptions, removeSubscriptions }
export async function runPoll({ readIndoor, readOutdoor, store, sendPush, alpha, now = new Date(), retry }) {
  const { data: previous, sha } = await store.readLatest();
  if (previous && now.getTime() - new Date(previous.updatedAt).getTime() < MIN_INTERVAL_MS) {
    return { skipped: "直前に更新済み" };
  }

  const [indoor, outdoorRaw, commandRecord] = await Promise.all([
    withRetry("室内のセンサー", async () => requireNumbers(await readIndoor(), ["temperature", "humidity"]), retry),
    withRetry("気象庁のデータ", async () => requireNumbers(await readOutdoor(), ["temperature", "humidity"]), retry),
    store.readCommand(),
  ]);

  const outdoor = { temperature: outdoorRaw.temperature, humidity: outdoorRaw.humidity };
  const output = {
    updatedAt: now.toISOString(),
    indoor,
    outdoor: { ...outdoor, observedAt: outdoorRaw.observedAt },
    ...decide({ indoor, outdoor, precipitation10m: outdoorRaw.precipitation10m, alpha }),
    acFeedback: evaluateAcFeedback({ commandRecord, currentIndoorTemperature: indoor.temperature }),
    overcoolingWarning: evaluateOvercooling({ commandRecord, currentIndoorTemperature: indoor.temperature }),
  };

  // 先に保存する。二重に呼ばれたときは片方の保存が409で断られるので、通知も1回で済む
  try {
    await store.writeLatest(output, sha);
  } catch (err) {
    if (err.status === 409) return { skipped: "同時に動いた回が保存済み" };
    throw err;
  }

  const messages = buildNotificationMessages(previous, output);
  if (messages.length > 0) {
    const subscriptions = (await store.readSubscriptions()) ?? [];
    const dead = new Set();
    for (const { title, body } of messages) {
      const { deadEndpoints } = await sendPush({ subscriptions, title, body });
      deadEndpoints.forEach((endpoint) => dead.add(endpoint));
    }
    if (dead.size > 0) await store.removeSubscriptions(dead);
  }

  return { output, notified: messages.map((m) => m.title) };
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
