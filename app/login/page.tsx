"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`/api/auth/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Có lỗi xảy ra");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Không kết nối được máy chủ");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <div
        className="glass-card"
        style={{ width: "100%", maxWidth: 360, padding: 32, textAlign: "center" }}
      >
        <div style={{ fontSize: 13, letterSpacing: 2, color: "var(--text-secondary)" }}>
          WELCOME {mode === "login" ? "BACK" : "TO"}
        </div>
        <h1 style={{ margin: "8px 0 24px", fontSize: 24 }}>
          {mode === "login" ? "Đăng nhập" : "Đăng ký"}
        </h1>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ textAlign: "left" }}>
            <label style={{ fontSize: 13, color: "var(--text-secondary)" }}>Username</label>
            <input
              className="input-field"
              style={{ marginTop: 6 }}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
            />
          </div>

          <div style={{ textAlign: "left" }}>
            <label style={{ fontSize: 13, color: "var(--text-secondary)" }}>Password</label>
            <input
              className="input-field"
              style={{ marginTop: 6 }}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </div>

          {error && (
            <div style={{ color: "var(--danger)", fontSize: 13, textAlign: "left" }}>{error}</div>
          )}

          <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: 8 }}>
            {loading ? "Đang xử lý..." : mode === "login" ? "Đăng nhập" : "Đăng ký"}
          </button>
        </form>

        <div style={{ marginTop: 20, fontSize: 13, color: "var(--text-secondary)" }}>
          {mode === "login" ? "Chưa có tài khoản? " : "Đã có tài khoản? "}
          <button
            onClick={() => setMode(mode === "login" ? "register" : "login")}
            style={{ background: "none", border: "none", color: "var(--accent-from)", padding: 0 }}
          >
            {mode === "login" ? "Đăng ký" : "Đăng nhập"}
          </button>
        </div>
      </div>
    </main>
  );
}
