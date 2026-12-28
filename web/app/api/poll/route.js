import { NextResponse } from "next/server";
import { config } from "../../../lib/config";
import { getJsonFile, putJsonFile } from "../../../lib/github";
import { runPoll } from "../../../lib/poll";
import { sendPushToAll } from "../../../lib/push";
import { getCo2MeterStatus } from "../../../lib/switchbot";
import { getAmedasStatus } from "../../../lib/weather";

// 部屋と外の数字を読んで判定し、data ブランチの data/latest.json に保存する。変化があればiPhoneへ通知する。
// Vercel Schedules（web/vercel.json）から15分ごとに呼ばれる（2026-12-28、GitHub Actionsの定期実行が
// 1日4〜5回しか動かなかったため移した）。認証は CRON_SECRET。エアコンは操作しない。

export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function handle(request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { SWITCHBOT_TOKEN: token, SWITCHBOT_SECRET: secret, VAPID_PRIVATE_KEY: vapidPrivateKey } = process.env;
  const githubToken = process.env.GITHUB_WRITE_TOKEN;
  if (!token || !secret || !vapidPrivateKey || !githubToken) {
    return NextResponse.json({ error: "サーバー側の環境変数が未設定です" }, { status: 500 });
  }

  const main = { token: githubToken, owner: config.githubOwner, repo: config.githubRepo, branch: config.githubBranch };
  const latest = { ...main, branch: config.dataBranch, path: config.latestJsonPath };
  const subscriptionsFile = { ...main, path: config.pushSubscriptionsPath };

  const store = {
    readLatest: () => getJsonFile(latest),
    writeLatest: (data, sha) =>
      putJsonFile({ ...latest, data, sha, message: `Update judgment result ${data.updatedAt}` }),
    readCommand: async () => (await getJsonFile({ ...main, path: config.acLastCommandPath })).data,
    readSubscriptions: async () => (await getJsonFile(subscriptionsFile)).data,
    removeSubscriptions: async (dead) => {
      const { data, sha } = await getJsonFile(subscriptionsFile);
      const alive = (data ?? []).filter((s) => !dead.has(s.endpoint));
      await putJsonFile({ ...subscriptionsFile, data: alive, sha, message: "Remove expired push subscriptions" });
    },
  };

  try {
    const result = await runPoll({
      readIndoor: () => getCo2MeterStatus({ token, secret, deviceId: config.switchbotCo2DeviceId }),
      readOutdoor: () => getAmedasStatus({ stationId: config.amedasStationId }),
      store,
      sendPush: (message) => sendPushToAll({ ...message, vapidPrivateKey }),
      alpha: config.alpha,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error(`データの更新に失敗しました: ${err.message}`);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
