"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    setLoading(false);

    if (res.ok) {
      router.push("/");
      router.refresh();
    } else {
      setError("パスワードが違います");
    }
  }

  return (
    <main className="container app-main py-5">
      <div className="card">
        <div className="card-body p-4">
          <h1 className="h5 fw-bold mb-4">窓開け／エアコン判断アプリ</h1>
          <form onSubmit={handleSubmit}>
            <label htmlFor="password" className="form-label">パスワード</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              className="form-control form-control-lg"
            />
            <button type="submit" disabled={loading} className="btn btn-primary fw-bold w-100 mt-3">
              {loading ? "確認中…" : "ログイン"}
            </button>
            {error && <p role="alert" className="text-danger mt-3 mb-0">{error}</p>}
          </form>
        </div>
      </div>
    </main>
  );
}
