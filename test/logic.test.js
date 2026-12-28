import { test } from "node:test";
import assert from "node:assert/strict";
import { decide } from "../src/logic.js";

test("暑い・屋外の方が涼しく乾いている・屋外も十分快適 → 窓を開ける", () => {
  const result = decide({
    indoor: { temperature: 30, humidity: 55 },
    outdoor: { temperature: 20, humidity: 50 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "窓を開ける");
});

test("暑い・屋外の方が涼しく乾いているが、屋外自体まだ蒸し暑い（DI>70） → 窓を開けても解決しないのでエアコン", () => {
  const result = decide({
    indoor: { temperature: 29.7, humidity: 59 },
    outdoor: { temperature: 23.9, humidity: 81 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "エアコン（冷房）");
  assert.match(result.reason, /外も蒸し暑い/);
});

test("暑い・屋外の方が涼しいが絶対湿度がわずかに高い（差0.8g/m³） → α=2.0の許容差分内なので窓を開ける", () => {
  const result = decide({
    indoor: { temperature: 26.5, humidity: 52 },
    outdoor: { temperature: 19.3, humidity: 83 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "窓を開ける");
});

test("暑い・屋外の方が湿っている → エアコン（冷房）と推奨温度・強風が出る", () => {
  const result = decide({
    indoor: { temperature: 32, humidity: 58 },
    outdoor: { temperature: 23.6, humidity: 84 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "エアコン（冷房）");
  assert.equal(result.recommendedTemperature, 26);
  assert.equal(result.recommendedFanSpeed, "強風");
});

test("冷房の推奨設定温度: 湿度55%未満 → 27℃", () => {
  const result = decide({
    indoor: { temperature: 30, humidity: 50 },
    outdoor: { temperature: 31, humidity: 50 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "エアコン（冷房）");
  assert.equal(result.recommendedTemperature, 27);
});

test("冷房の推奨設定温度: 湿度55%以上 → 26℃", () => {
  const result = decide({
    indoor: { temperature: 30, humidity: 55 },
    outdoor: { temperature: 31, humidity: 55 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "エアコン（冷房）");
  assert.equal(result.recommendedTemperature, 26);
});

test("暑い・湿度が非常に高い → エアコン（除湿）、風量は常に弱風", () => {
  const result = decide({
    indoor: { temperature: 28, humidity: 75 },
    outdoor: { temperature: 27, humidity: 80 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "エアコン（除湿）");
  assert.match(result.reason, /除湿をつけて/);
  assert.equal(result.recommendedFanSpeed, "弱風");
});

test("冷房・現在温度と推奨温度の差が2〜5℃ → 中風", () => {
  const result = decide({
    indoor: { temperature: 29, humidity: 55 },
    outdoor: { temperature: 30, humidity: 50 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "エアコン（冷房）");
  assert.equal(result.recommendedTemperature, 26);
  assert.equal(result.recommendedFanSpeed, "中風");
});

test("冷房・現在温度が推奨温度に近い → 自動", () => {
  const result = decide({
    indoor: { temperature: 24, humidity: 60 },
    outdoor: { temperature: 25, humidity: 70 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "エアコン（冷房）");
  assert.equal(result.recommendedFanSpeed, "自動");
});

test("雨天 → 暑くても窓を開けない", () => {
  const result = decide({
    indoor: { temperature: 30, humidity: 60 },
    outdoor: { temperature: 20, humidity: 50 },
    precipitation10m: 1,
  });
  assert.equal(result.judgment, "エアコン（冷房）");
});

test("寒い・屋外の方がさらに寒い → エアコン（暖房）またはストーブ", () => {
  const result = decide({
    indoor: { temperature: 15, humidity: 45 },
    outdoor: { temperature: 5, humidity: 60 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "エアコン（暖房）またはストーブ");
  assert.equal(result.recommendedTemperature, 20);
});

test("寒い・屋外の方が暖かいが、屋外自体まだ寒い（18℃未満） → 窓を開けても解決しないので暖房", () => {
  const result = decide({
    indoor: { temperature: 10, humidity: 45 },
    outdoor: { temperature: 15, humidity: 50 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "エアコン（暖房）またはストーブ");
  assert.equal(result.judgmentLabel, "窓を閉めて暖房");
});

test("寒い・屋外の方が暖かい → 窓を開ける", () => {
  const result = decide({
    indoor: { temperature: 15, humidity: 45 },
    outdoor: { temperature: 22, humidity: 50 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "窓を開ける");
});

test("快適だが乾燥 → どちらでもいい、ただし加湿の注意書きが付く", () => {
  const result = decide({
    indoor: { temperature: 21, humidity: 30 },
    outdoor: { temperature: 18, humidity: 50 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "どちらでもいい");
  assert.match(result.humidityNote, /加湿/);
});

test("快適・湿度も十分 → どちらでもいい、注意書きなし", () => {
  const result = decide({
    indoor: { temperature: 22, humidity: 50 },
    outdoor: { temperature: 20, humidity: 55 },
    precipitation10m: 0,
  });
  assert.equal(result.judgment, "どちらでもいい");
  assert.equal(result.humidityNote, null);
});

// 2026-12-28に本人と決めたパターン。[名前, 部屋[気温,湿度], 外[気温,湿度], 雨, CO2, 見出し, 説明]
const CO2 = "部屋のCO2（二酸化炭素）が増えています。";
const PATTERNS = [
  ["① 部屋が蒸し暑い・外が寒い", [25, 50], [-5, 60], 0, 700, "数分だけ窓を開ける", "部屋は25.0℃で、暑いです。外は寒いので、数分たったら窓を閉めてください。暖房がついていたら、弱めてください。"],
  ["② 部屋が蒸し暑い・外がちょうどいい", [27, 55], [22.8, 50], 0, 700, "窓を開ける", "外のほうが4.2℃涼しいです。窓を開けると、部屋が涼しくなります。"],
  ["② 外の気温のほうが高いが、さらっとしている", [22, 90], [23, 40], 0, 700, "窓を開ける", "部屋は湿気が多く、蒸し暑いです。外の空気のほうが、さらっとしています。"],
  ["③ 外も蒸し暑い（冷房）", [29, 58], [31, 60], 0, 700, "窓を閉めて冷房", "部屋は蒸し暑いです。外も蒸し暑いので、窓を閉めて、冷房をつけてください。"],
  ["③ 外も蒸し暑い（除湿）", [28, 75], [27, 80], 0, 700, "窓を閉めて除湿", "部屋は蒸し暑いです。外も蒸し暑いので、窓を閉めて、除湿をつけてください。"],
  ["③ 外は涼しいが湿気が多い", [26, 45], [20, 95], 0, 700, "窓を閉めて冷房", "部屋は蒸し暑いです。外は湿気が多いので、窓を閉めて、冷房をつけてください。"],
  ["④ 部屋はちょうどいい・外が寒い", [20.6, 33], [-5.4, 84], 0, 919, "窓は閉めておく", "部屋は20.6℃で、ちょうどいい温度です。外は寒いです。暖房は今のままで大丈夫です。"],
  ["⑤ どちらもちょうどいい", [23, 50], [20.1, 55], 0, 700, "窓は開けても閉めてもいい", "部屋も外も、ちょうどいい温度です。暖房も冷房も、つけなくて大丈夫です。"],
  ["⑥ 部屋はちょうどいい・外が蒸し暑い", [23, 50], [31, 60], 0, 700, "窓は閉めておく", "部屋は23.0℃で、ちょうどいい温度です。外は蒸し暑いです。エアコンは今のままで大丈夫です。"],
  ["⑦ どちらも寒い", [16.5, 45], [-5, 60], 0, 700, "窓を閉めて暖房", "部屋は16.5℃で、寒いです。暖房をつけてください。もうついていたら、少し強めてください。"],
  ["⑧ 部屋が寒い・外が18℃以上", [16.5, 45], [19.6, 50], 0, 700, "窓を開ける", "部屋は16.5℃で、寒いです。外のほうが3.1℃暖かいので、窓を開けてください。"],
  ["① 雨や雪", [25, 50], [-5, 60], 1, 700, "窓は閉めておく", "雨や雪が降っています。部屋は25.0℃で、暑いです。暖房がついていたら弱め、ついていなければ冷房を使ってください。"],
  ["② 雨や雪", [27, 55], [22.8, 50], 1, 700, "窓を閉めて冷房", "雨や雪が降っています。部屋は蒸し暑いです。窓を閉めて、冷房をつけてください。"],
  ["④ 雨や雪", [20.6, 33], [-5.4, 84], 1, 919, "窓は閉めておく", "雨や雪が降っています。部屋は20.6℃で、ちょうどいい温度です。外は寒いです。暖房は今のままで大丈夫です。"],
  ["⑤ 雨や雪", [23, 50], [20.1, 55], 1, 700, "窓は閉めておく", "雨や雪が降っています。部屋は23.0℃で、ちょうどいい温度です。暖房も冷房も、つけなくて大丈夫です。"],
  ["⑧ 雨や雪", [16.5, 45], [19.6, 50], 1, 700, "窓を閉めて暖房", "雨や雪が降っています。部屋は16.5℃で、寒いです。暖房をつけてください。もうついていたら、少し強めてください。"],
  ["⑨ CO2が多い・外がちょうどいい", [23, 50], [20.1, 55], 0, 1001, "窓を開けて換気する", `${CO2}窓を開けて、空気を入れかえてください。`],
  ["⑩ CO2が多い・外が寒い", [22.4, 36], [-2.2, 66], 0, 1326, "数分だけ窓を開けて換気", `${CO2}数分たったら、窓を閉めてください。`],
  ["⑩ CO2が多い・部屋も寒い", [16.5, 45], [-5, 60], 0, 1326, "数分だけ窓を開けて換気", `${CO2}数分たったら、窓を閉めてください。閉めたら、暖房をつけてください。`],
  ["⑩ CO2が多い・部屋も外も蒸し暑い", [29, 58], [31, 60], 0, 1326, "数分だけ窓を開けて換気", `${CO2}数分たったら、窓を閉めてください。閉めたら、冷房をつけてください。`],
  ["⑩ CO2が多い・部屋が蒸し暑く外が寒い", [25, 50], [-5, 60], 0, 1326, "数分だけ窓を開けて換気", `${CO2}数分たったら、窓を閉めてください。暖房がついていたら、弱めてください。`],
  ["⑪ CO2が多い・雨や雪", [22.4, 36], [-2.2, 66], 1, 1326, "数分だけ窓を開けて換気", `${CO2}雨や雪がふきこまない窓を開けて、数分たったら閉めてください。`],
];

for (const [name, room, outside, precipitation10m, co2, label, reason] of PATTERNS) {
  test(`文言 ${name}`, () => {
    const result = decide({
      indoor: { temperature: room[0], humidity: room[1], co2 },
      outdoor: { temperature: outside[0], humidity: outside[1] },
      precipitation10m,
    });
    assert.equal(result.judgmentLabel, label);
    assert.equal(result.reason, reason);
  });
}

test("CO2がちょうど1000ppm → まだ換気の見出しにしない", () => {
  const result = decide({
    indoor: { temperature: 20.6, humidity: 45, co2: 1000 },
    outdoor: { temperature: -5, humidity: 60 },
    precipitation10m: 0,
  });
  assert.equal(result.judgmentLabel, "窓は閉めておく");
});
