// 窓開け／エアコン判断ロジック
//
// 「夏ロジック／冬ロジック」という季節の決め打ちをせず、室内の実測値（DI・気温・湿度）だけで
// 「暑い／寒い／快適」を毎回判定する統一ロジック（2026-07-22、Handoff-v1.mdの季節限定ロジックから拡張）。

export const COMFORTABLE_DI_THRESHOLD = 70; // これを超えると「暑くて不快」
export const COLD_TEMP_THRESHOLD = 18; // これを下回ると「寒い」（一般的な室内快適温度の下限）
export const DRY_HUMIDITY_THRESHOLD = 40; // これを下回ると「乾燥」
export const HIGH_HUMIDITY_THRESHOLD = 65; // 暑い判定の中でも、これ以上の湿度なら冷房より除湿を優先
export const DEFAULT_ALPHA = 2.0; // 絶対湿度の許容差分（湿気を持ち込むかの判定閾値。電気代優先のため0→2.0 g/m³に緩和、2026-07-25）
export const HEATING_TARGET_TEMP = 20; // 暖房の推奨設定温度（固定値。DIは寒さ側を評価できないため）
export const HIGH_FAN_TEMP_GAP = 5; // 冷房：現在温度と推奨温度の差がこれ以上なら強風
export const MEDIUM_FAN_TEMP_GAP = 2; // 冷房：現在温度と推奨温度の差がこれ以上なら中風
export const COOLING_HUMIDITY_SPLIT = 55; // これ以上の湿度なら基本設定温度を1℃下げる
export const COOLING_BASE_TEMP_LOW_HUMIDITY = 27; // 湿度が低め（55%未満）のときの基本設定温度
export const COOLING_BASE_TEMP_HIGH_HUMIDITY = 26; // 湿度が高め（55%以上）のときの基本設定温度
// CO2濃度の区分（2026-08-20、SwitchBot CO2センサー`W4900010`の付属マニュアル記載の基準表に準拠）。
// 本体LEDの色分けと同じ区切りにすることで、アプリの表示と実機の見た目が食い違わないようにしている。
export const HIGH_CO2_THRESHOLD = 1000; // これを超えると「注意」（換気推奨の通知もこの閾値で出す）
export const VENTILATION_REQUIRED_CO2_THRESHOLD = 1400; // これを超えると「要換気」

// CO2濃度から区分・色・影響の説明を返す。co2が未取得（undefined/null）ならnull。
export function evaluateCo2Level(co2) {
  if (co2 === undefined || co2 === null) return null;

  if (co2 > VENTILATION_REQUIRED_CO2_THRESHOLD) {
    return { level: "要換気", color: "red", description: "すぐに換気してください。" };
  }
  if (co2 > HIGH_CO2_THRESHOLD) {
    return { level: "注意", color: "yellow", description: "眠くなったり、不快に感じたりするレベルです。換気してください。" };
  }
  return { level: "良好", color: "green", description: "換気がよくできている部屋のレベルです。" };
}

// 快適さ判定でのみ使う、体感寄りの「暑い」境界（2026-08-21）。decide()の判定基準
// COMFORTABLE_DI_THRESHOLD（70）とは意図的に別値。DI70は伝統的な不快指数の区分でも
// 「暑くない」の範囲であり、体感的な「快適」の目安としては厳しすぎる（本人指摘を受け、
// DI71〜75では「エアコン推奨だが快適さアイコンは快適」という状態を許容する方針で決定）。
// なお70〜75も「暑くない」区分のため、75超で「やや暑い」に切り替わる伝統的な区分に準拠。
export const COMFORT_DI_THRESHOLD = 75;

// 室内の温度・湿度から快適さを区分・色・説明で返す（2026-08-21追加）。
// 寒さ側はdecide()と同じCOLD_TEMP_THRESHOLDを使うが、暑さ側は上記COMFORT_DI_THRESHOLD
// （体感寄りの75）を使う。decide()自体はCOMFORTABLE_DI_THRESHOLD（70）で判定するため、
// 「判定はエアコン推奨だが快適さアイコンは快適」という乖離がDI71〜75の範囲で起こり得るが、
// 目的が違う指標（判定は保守的に早めの対処を促す、快適さ表示は体感に忠実）と割り切っている。
export function evaluateComfortLevel(temperature, humidity) {
  if (temperature === undefined || temperature === null || humidity === undefined || humidity === null) {
    return null;
  }

  if (temperature < COLD_TEMP_THRESHOLD) {
    return { level: "寒い", color: "red", description: "室温が低く、寒く感じるレベルです。" };
  }

  const di = calculateDI(temperature, humidity);

  if (di > COMFORT_DI_THRESHOLD) {
    return { level: "暑い", color: "red", description: "気温・湿度が高く、蒸し暑く感じるレベルです。" };
  }
  return { level: "快適", color: "green", description: "気温・湿度ともに快適なレベルです。" };
}

// 不快指数（DI）: 体感の快適さを判定する指標（暑さ側のみ意味を持つ）
export function calculateDI(temperature, humidity) {
  return 0.81 * temperature + 0.01 * humidity * (0.99 * temperature - 14.3) + 46.3;
}

// 絶対湿度（AH, g/m³）: 室内外の「実際の水分量」を比較するための仲介指標
// 相対湿度(humidity)は 0-100(%) で受け取り、計算時に 0-1 の比率に変換する
export function calculateAH(temperature, humidity) {
  const saturationVaporPressure = 6.112 * Math.exp((17.62 * temperature) / (243.12 + temperature));
  const relativeHumidityRatio = humidity / 100;
  return (217 * (saturationVaporPressure * relativeHumidityRatio)) / (273.15 + temperature);
}

// 冷房の推奨設定温度：湿度に応じて26〜27℃を基本とするシンプルな方式。
// 従来はDI=70になる気温を逆算していたが、DI70は「快適」ではなく「やや不快の境界」を
// 意味する値であり、湿度が高いと現実的でない低温（23℃台等）が算出される問題があった
// （2026-07-23、本人からのフィードバックを受けて変更）。
export function recommendCoolingTemp(humidity) {
  return humidity >= COOLING_HUMIDITY_SPLIT ? COOLING_BASE_TEMP_HIGH_HUMIDITY : COOLING_BASE_TEMP_LOW_HUMIDITY;
}

// 冷房時の推奨風量：現在の室温と推奨設定温度の差（＝下げる必要がある幅）から決める。
// 除湿は常に弱風固定（強風にしても除湿効率は大きく上がらず、体感的に冷えすぎるため）。
export function recommendCoolingFanSpeed(currentTemperature, recommendedTemperature) {
  const gap = currentTemperature - recommendedTemperature;
  if (gap >= HIGH_FAN_TEMP_GAP) return "強風";
  if (gap >= MEDIUM_FAN_TEMP_GAP) return "中風";
  return "自動";
}

/**
 * 戻り値の judgment はエアコン操作の可否や通知の比較に使う内部の値。
 * 画面と通知に出すのは judgmentLabel（見出し）と reason（説明）で、describe() が作る。
 * @param {{temperature: number, humidity: number, co2?: number}} indoor
 * @param {{temperature: number, humidity: number}} outdoor
 * @param {number} precipitation10m 直近10分間の降水量(mm)
 * @param {number} [alpha] 絶対湿度の許容差分
 */
export function decide({ indoor, outdoor, precipitation10m, alpha = DEFAULT_ALPHA }) {
  const indoorDI = calculateDI(indoor.temperature, indoor.humidity);
  const outdoorDI = calculateDI(outdoor.temperature, outdoor.humidity);
  const indoorAH = calculateAH(indoor.temperature, indoor.humidity);
  const outdoorAH = calculateAH(outdoor.temperature, outdoor.humidity);

  // 部屋と外を「寒い・ちょうどいい・蒸し暑い」に分ける（2026-12-28、本人と整理したパターン）
  const situation = {
    room: classify(indoor.temperature, indoorDI),
    outside: classify(outdoor.temperature, outdoorDI),
    isRaining: precipitation10m > 0,
    isOutsideDamp: outdoorAH > indoorAH + alpha, // 窓を開けると湿気が入る
    needsVentilation: indoor.co2 !== undefined && indoor.co2 !== null && indoor.co2 > HIGH_CO2_THRESHOLD,
  };

  const choice = choose(situation, indoor);

  return {
    judgment: choice.judgment,
    ...describe({ ...situation, judgment: choice.judgment, indoor, outdoor }),
    ...(choice.recommendedTemperature !== undefined && { recommendedTemperature: choice.recommendedTemperature }),
    ...(choice.recommendedFanSpeed !== undefined && { recommendedFanSpeed: choice.recommendedFanSpeed }),
    humidityNote:
      indoor.humidity < DRY_HUMIDITY_THRESHOLD ? "部屋が乾燥しています。加湿器を使うのがおすすめです。" : null,
    co2Note: situation.needsVentilation ? "部屋のCO2（二酸化炭素）が増えています。換気してください。" : null,
    indoorDI: round1(indoorDI),
    outdoorDI: round1(outdoorDI),
    indoorAH: round1(indoorAH),
    outdoorAH: round1(outdoorAH),
    co2Level: evaluateCo2Level(indoor.co2),
    comfortLevel: evaluateComfortLevel(indoor.temperature, indoor.humidity),
  };
}

function classify(temperature, di) {
  if (di > COMFORTABLE_DI_THRESHOLD) return "蒸し暑い";
  if (temperature < COLD_TEMP_THRESHOLD) return "寒い";
  return "ちょうどいい";
}

// 部屋の温度と湿気だけで決める判定（CO2は見出しと説明にだけ反映する）
function choose({ room, outside, isRaining, isOutsideDamp }, indoor) {
  if (room === "蒸し暑い") {
    if (!isRaining && outside !== "蒸し暑い" && !isOutsideDamp) return { judgment: "窓を開ける" };

    const isHumidityDriven = indoor.humidity >= HIGH_HUMIDITY_THRESHOLD;
    const recommendedTemperature = recommendCoolingTemp(indoor.humidity);
    return {
      judgment: isHumidityDriven ? "エアコン（除湿）" : "エアコン（冷房）",
      recommendedTemperature,
      recommendedFanSpeed: isHumidityDriven
        ? "弱風"
        : recommendCoolingFanSpeed(indoor.temperature, recommendedTemperature),
    };
  }

  if (room === "寒い") {
    // 外もまだ寒いとき（18℃未満）は、部屋より暖かくても、窓を開けて十分には暖まらない
    if (!isRaining && outside !== "寒い") return { judgment: "窓を開ける" };
    return { judgment: "エアコン（暖房）またはストーブ", recommendedTemperature: HEATING_TARGET_TEMP };
  }

  return { judgment: "どちらでもいい" };
}

// 見出し（窓をどうするか）と説明を、パターンごとに作る（文言は2026-12-28に本人が決定）。
// アプリは暖房・冷房がついているかを知らないので、「ついていたら」の形で書く。
function describe({ room, outside, isRaining, isOutsideDamp, needsVentilation, judgment, indoor, outdoor }) {
  const cooling = judgment === "エアコン（除湿）" ? "除湿" : "冷房";
  const rain = isRaining ? "雨や雪が降っています。" : "";
  const temperature = `部屋は${indoor.temperature.toFixed(1)}℃で、`;
  const say = (judgmentLabel, reason) => ({ judgmentLabel, reason });

  // CO2が多いときは、部屋の温度に関係なく換気を優先する
  if (needsVentilation) {
    const co2 = "部屋のCO2（二酸化炭素）が増えています。";
    if (!isRaining && outside === "ちょうどいい" && !(room === "蒸し暑い" && isOutsideDamp)) {
      return say("窓を開けて換気する", `${co2}窓を開けて、空気を入れかえてください。`);
    }
    const close = isRaining
      ? "雨や雪がふきこまない窓を開けて、数分たったら閉めてください。"
      : "数分たったら、窓を閉めてください。";
    return say("数分だけ窓を開けて換気", `${co2}${close}${afterVentilation()}`);
  }

  if (room === "蒸し暑い") {
    if (outside === "寒い" && isRaining) {
      return say("窓は閉めておく", `${rain}${temperature}暑いです。暖房がついていたら弱め、ついていなければ${cooling}を使ってください。`);
    }
    if (judgment === "窓を開ける") {
      if (outside === "寒い") {
        return say("数分だけ窓を開ける", `${temperature}暑いです。外は寒いので、数分たったら窓を閉めてください。暖房がついていたら、弱めてください。`);
      }
      const gap = round1(indoor.temperature - outdoor.temperature);
      return say(
        "窓を開ける",
        gap > 0
          ? `外のほうが${gap}℃涼しいです。窓を開けると、部屋が涼しくなります。`
          : "部屋は湿気が多く、蒸し暑いです。外の空気のほうが、さらっとしています。"
      );
    }
    const why = isRaining ? "" : outside === "蒸し暑い" ? "外も蒸し暑いので、" : "外は湿気が多いので、";
    return say(`窓を閉めて${cooling}`, `${rain}部屋は蒸し暑いです。${why}窓を閉めて、${cooling}をつけてください。`);
  }

  if (room === "寒い") {
    if (judgment === "窓を開ける") {
      const gap = round1(outdoor.temperature - indoor.temperature);
      return say("窓を開ける", `${temperature}寒いです。外のほうが${gap}℃暖かいので、窓を開けてください。`);
    }
    return say("窓を閉めて暖房", `${rain}${temperature}寒いです。暖房をつけてください。もうついていたら、少し強めてください。`);
  }

  if (outside === "寒い") {
    return say("窓は閉めておく", `${rain}${temperature}ちょうどいい温度です。外は寒いです。暖房は今のままで大丈夫です。`);
  }
  if (outside === "蒸し暑い") {
    return say("窓は閉めておく", `${rain}${temperature}ちょうどいい温度です。外は蒸し暑いです。エアコンは今のままで大丈夫です。`);
  }
  return isRaining
    ? say("窓は閉めておく", `${rain}${temperature}ちょうどいい温度です。暖房も冷房も、つけなくて大丈夫です。`)
    : say("窓は開けても閉めてもいい", "部屋も外も、ちょうどいい温度です。暖房も冷房も、つけなくて大丈夫です。");

  // 換気したあとの冷暖房の案内（換気を優先しても、暑い・寒いの案内を消さないため）
  function afterVentilation() {
    if (room === "寒い") return "閉めたら、暖房をつけてください。";
    if (room !== "蒸し暑い") return "";
    if (outside !== "寒い") return `閉めたら、${cooling}をつけてください。`;
    return isRaining || isOutsideDamp
      ? `暖房がついていたら弱め、ついていなければ${cooling}を使ってください。`
      : "暖房がついていたら、弱めてください。";
  }
}

function round1(n) {
  return Math.round(n * 10) / 10;
}
