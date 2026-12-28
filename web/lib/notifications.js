// 前回の判定と比較し、通知すべき変化があれば {title, body} のリストを返す
export function buildNotificationMessages(previous, current) {
  const messages = [];

  // 見出しが無い古いデータと比べるときは、判定の値だけで比べる
  const headlineChanged =
    Boolean(previous?.judgmentLabel && current.judgmentLabel) && previous.judgmentLabel !== current.judgmentLabel;

  if (previous && (previous.judgment !== current.judgment || headlineChanged)) {
    messages.push({ title: `判定が変わりました: ${current.judgmentLabel ?? current.judgment}`, body: current.reason });
  }

  const previousNote = previous?.humidityNote ?? null;
  const currentNote = current.humidityNote ?? null;
  if (previousNote !== currentNote) {
    if (currentNote) {
      messages.push({ title: "乾燥注意", body: currentNote });
    } else if (previousNote) {
      messages.push({ title: "乾燥注意は解消しました", body: "部屋の湿度が40%以上に戻りました。" });
    }
  }

  const previousCo2Note = previous?.co2Note ?? null;
  const currentCo2Note = current.co2Note ?? null;
  // 見出しが変わった通知で換気のことも伝わるので、同じ内容を2回送らない
  if (previousCo2Note !== currentCo2Note && !headlineChanged) {
    if (currentCo2Note) {
      messages.push({ title: "換気してください", body: currentCo2Note });
    } else if (previousCo2Note) {
      messages.push({ title: "換気はもう十分です", body: "部屋のCO2が1000ppm以下に戻りました。" });
    }
  }

  const previousOvercooling = previous?.overcoolingWarning ?? null;
  const currentOvercooling = current.overcoolingWarning ?? null;
  if (previousOvercooling !== currentOvercooling && currentOvercooling) {
    messages.push({ title: "冷えすぎ注意", body: currentOvercooling });
  }

  return messages;
}
