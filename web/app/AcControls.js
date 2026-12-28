"use client";

import { useState } from "react";

const AC_JUDGMENTS = ["エアコン（冷房）", "エアコン（除湿）"];

export default function AcControls({ judgment, recommendedTemperature, recommendedFanSpeed, modeLabel }) {
  const [status, setStatus] = useState(null); // null | "loading" | { ok } | { error }

  const canExecute = AC_JUDGMENTS.includes(judgment);

  async function handleExecute() {
    const confirmed = window.confirm(
      `この設定でエアコンをつけます。よろしいですか？\n\n${modeLabel}・${recommendedTemperature}℃・${recommendedFanSpeed ?? "自動"}\n\n※エアコンが動いたか、自分の目で確かめてください。`
    );
    if (!confirmed) return;

    setStatus("loading");
    const res = await fetch("/api/apply-ac", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "on" }),
    });
    const body = await res.json();
    setStatus(res.ok ? { ok: true } : { error: body.error });
  }

  async function handleOff() {
    const confirmed = window.confirm("エアコンを消します。よろしいですか？");
    if (!confirmed) return;

    setStatus("loading");
    const res = await fetch("/api/apply-ac", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "off" }),
    });
    const body = await res.json();
    setStatus(res.ok ? { ok: true } : { error: body.error });
  }

  return (
    <div className="d-grid gap-2 mt-3">
      {canExecute && (
        <button
          onClick={handleExecute}
          disabled={status === "loading"}
          className="btn btn-primary btn-lg fs-6 fw-bold"
        >
          この設定でエアコンをつける
        </button>
      )}
      <button
        onClick={handleOff}
        disabled={status === "loading"}
        className="btn btn-outline-primary fw-bold"
      >
        エアコンを消す
      </button>

      {status === "loading" && <p className="mb-0">送信中…</p>}
      {status?.ok && <p className="text-success mb-0">送りました。エアコンが動いているか、自分の目で確かめてください。</p>}
      {status?.error && <p className="text-danger mb-0">エラー: {status.error}</p>}
    </div>
  );
}
