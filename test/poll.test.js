import { test } from "node:test";
import assert from "node:assert/strict";
import { runPoll } from "../web/lib/poll.js";
import { staleMessage } from "../web/lib/stale.js";

const now = new Date("2026-12-28T06:00:00.000Z");
const retry = { waits: [1, 1], sleep: async () => {} };
const INDOOR = { temperature: 20.6, humidity: 45, co2: 800 };
const OUTDOOR = { temperature: -5, humidity: 60, precipitation10m: 0, observedAt: "2026-12-28T15:00:00+09:00" };

function setup({ previous = null, indoor = [INDOOR], writeError, dead = [] } = {}) {
  const log = { reads: 0, written: [], sent: [], removed: [] };
  return {
    log,
    args: {
      now,
      retry,
      alpha: 2,
      readIndoor: async () => {
        const value = indoor[Math.min(log.reads++, indoor.length - 1)];
        if (value instanceof Error) throw value;
        return value;
      },
      readOutdoor: async () => OUTDOOR,
      sendPush: async (message) => {
        log.sent.push(message.title);
        return { deadEndpoints: dead };
      },
      store: {
        readLatest: async () => ({ data: previous, sha: "abc" }),
        writeLatest: async (data, sha) => {
          if (writeError) throw writeError;
          log.written.push([data, sha]);
        },
        readCommand: async () => null,
        readSubscriptions: async () => [{ endpoint: "a" }],
        removeSubscriptions: async (set) => log.removed.push(...set),
      },
    },
  };
}

const before = (extra) => ({
  updatedAt: "2026-12-28T05:45:00.000Z",
  judgment: "どちらでもいい",
  judgmentLabel: "窓は閉めておく",
  humidityNote: null,
  co2Note: null,
  ...extra,
});

test("更新：判定が同じ → 保存だけして通知しない", async () => {
  const { args, log } = setup({ previous: before() });
  await runPoll(args);
  assert.equal(log.written.length, 1);
  assert.equal(log.written[0][0].judgmentLabel, "窓は閉めておく");
  assert.equal(log.written[0][1], "abc");
  assert.deepEqual(log.sent, []);
});

test("更新：CO2が増えた → 保存して1回だけ通知し、解除済みの購読先を消す", async () => {
  const { args, log } = setup({ previous: before(), indoor: [{ ...INDOOR, co2: 1326 }], dead: ["a"] });
  await runPoll(args);
  assert.deepEqual(log.sent, ["判定が変わりました: 数分だけ窓を開けて換気"]);
  assert.deepEqual(log.removed, ["a"]);
});

test("更新：センサーを2回読めなくても、3回目で読めれば保存する", async () => {
  const { args, log } = setup({ indoor: [new Error("一時的"), { temperature: null, humidity: 40 }, INDOOR] });
  await runPoll(args);
  assert.equal(log.reads, 3);
  assert.equal(log.written.length, 1);
});

test("更新：3回とも読めない → 前の数字を残し、通知しない", async () => {
  const { args, log } = setup({ previous: before(), indoor: [new Error("停止中")] });
  await assert.rejects(runPoll(args), /室内のセンサーを読めませんでした/);
  assert.equal(log.written.length, 0);
  assert.deepEqual(log.sent, []);
});

test("更新：二重に呼ばれた → 2回目は通知しない", async () => {
  const recent = setup({ previous: before({ updatedAt: "2026-12-28T05:59:30.000Z" }), indoor: [{ ...INDOOR, co2: 1326 }] });
  assert.ok((await runPoll(recent.args)).skipped);
  assert.equal(recent.log.reads, 0);

  const conflict = Object.assign(new Error("conflict"), { status: 409 });
  const raced = setup({ previous: before(), indoor: [{ ...INDOOR, co2: 1326 }], writeError: conflict });
  assert.ok((await runPoll(raced.args)).skipped);
  assert.deepEqual(raced.log.sent, []);
});

test("古い数字のお知らせ：60分までは出さず、こえたら出す", () => {
  assert.equal(staleMessage("2026-12-28T05:00:00.000Z", now), null);
  assert.match(staleMessage("2026-12-28T04:59:00.000Z", now), /1時間以上前/);
  assert.match(staleMessage("2026-12-27T19:39:19.758Z", now), /10時間以上前/);
});
