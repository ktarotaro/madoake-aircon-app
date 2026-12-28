// 赤外線リモコンは一方通行のため、エアコンが実際にコマンド通り反応したかをAPIでは確認できない。
// 代わりに「コマンド送信後、室温が期待する方向に動いているか」から間接的に推測する。
// 100%の確証にはならないため、あくまで参考情報として扱うこと（最終確認は目視）。

const CHECK_WINDOW_START_MIN = 15; // これより前は判定しない（エアコンの効果が出るまでの猶予）
const CHECK_WINDOW_END_MIN = 90; // これより後は判定対象外（古すぎるコマンドは無視）
const MEANINGFUL_TEMP_CHANGE = 0.3; // ℃。これ以上動いていれば「反応あり」とみなす

export function evaluateAcFeedback({ commandRecord, currentIndoorTemperature, now = new Date() }) {
  if (!commandRecord || commandRecord.power !== "on" || commandRecord.indoorTemperatureAtCommand == null) {
    return null;
  }

  const elapsedMin = (now.getTime() - new Date(commandRecord.sentAt).getTime()) / 60000;

  if (elapsedMin < CHECK_WINDOW_START_MIN) {
    return { status: "checking", message: `エアコンが効いているか確認中です（送ってから${Math.round(elapsedMin)}分）。` };
  }

  if (elapsedMin > CHECK_WINDOW_END_MIN) {
    return null;
  }

  const tempChange = currentIndoorTemperature - commandRecord.indoorTemperatureAtCommand;
  const roundedChange = Math.round(tempChange * 10) / 10;

  if (tempChange <= -MEANINGFUL_TEMP_CHANGE) {
    return {
      status: "ok",
      message: `${commandRecord.modeLabel}が効いているようです（送ったときより${Math.abs(roundedChange)}℃下がりました）。`,
    };
  }

  return {
    status: "warning",
    message: `${commandRecord.modeLabel}が効いていないかもしれません。エアコンが動いているか見てください（送ったときからの室温の変化：${roundedChange}℃）。`,
  };
}

// 冷房・除湿を送信した後、室温が推奨設定温度より下がりすぎていないかをチェックする（冷えすぎ通知）。
// commandRecordのmodeLabelで冷房・除湿かどうかを判定する（暖房は自動操作の対象外のため考慮不要）。
const OVERCOOL_MARGIN = 2; // ℃。目標温度よりこれ以上下がっていたら「下がりすぎ」とみなす
const OVERCOOL_CHECK_START_MIN = 15; // これより前は判定しない（エアコンの効果が出るまでの猶予）
const OVERCOOL_CHECK_END_MIN = 24 * 60; // これより後は判定対象外（1日以上前のコマンドは信頼しない）

export function evaluateOvercooling({ commandRecord, currentIndoorTemperature, now = new Date() }) {
  if (!commandRecord || commandRecord.power !== "on" || commandRecord.temperature == null) {
    return null;
  }
  if (commandRecord.modeLabel !== "冷房" && commandRecord.modeLabel !== "除湿") {
    return null;
  }

  const elapsedMin = (now.getTime() - new Date(commandRecord.sentAt).getTime()) / 60000;
  if (elapsedMin < OVERCOOL_CHECK_START_MIN || elapsedMin > OVERCOOL_CHECK_END_MIN) {
    return null;
  }

  if (currentIndoorTemperature <= commandRecord.temperature - OVERCOOL_MARGIN) {
    const sentAtLabel = new Date(commandRecord.sentAt).toLocaleTimeString("ja-JP", {
      timeZone: "Asia/Tokyo",
      hour: "2-digit",
      minute: "2-digit",
    });
    // 今の室温は入れない（室温が少し変わるたびに別の文とみなされ、通知が何度も出るため）
    return `室温が下がりすぎています。エアコンの設定を確認してください（${sentAtLabel}に送った設定は${commandRecord.temperature}℃）。`;
  }

  return null;
}
