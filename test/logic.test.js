import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, judgmentLabel } from "../src/logic.js";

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
  assert.match(result.reason, /十分涼しくなりません/);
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
  assert.match(result.reason, /湿気/);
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
  assert.match(result.reason, /十分暖まりません/);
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

test("室温はちょうどいい → 外の寒さとCO2に合わせて説明を変える", () => {
  const reasonFor = (indoorTemp, outdoorTemp, co2) => {
    const result = decide({
      indoor: { temperature: indoorTemp, humidity: 45, co2 },
      outdoor: { temperature: outdoorTemp, humidity: 60 },
      precipitation10m: 0,
    });
    assert.equal(judgmentLabel(result.judgment), "室温はちょうどいい");
    return result.reason;
  };
  const winter = "部屋は20.6℃です。外は寒いので、窓は閉めておきましょう。暖房は今のままで大丈夫です。";
  assert.equal(reasonFor(20.6, -5.4, 919), winter);
  assert.equal(reasonFor(20.6, 17.9, undefined), winter);
  assert.equal(reasonFor(23, 18, 919), "部屋は23.0℃です。エアコンはつけなくて大丈夫です。");
  // CO2が多い日は「窓は閉めて」と「換気して」を同時に出さない
  assert.equal(reasonFor(20.6, -5.4, 1180), "部屋は20.6℃です。暖房は今のままで大丈夫です。");
});
