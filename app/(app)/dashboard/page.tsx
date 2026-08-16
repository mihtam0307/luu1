"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Profile = {
  user: { username: string; storage_limit_bytes: number };
  storageUsedBytes: number;
  friendCount: number;
};

type FileRow = {
  id: string;
  name: string;
  size_bytes: number;
  created_at: string;
};

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [recentFiles, setRecentFiles] = useState<FileRow[]>([]);
  const [fileCount, setFileCount] = useState(0);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then(setProfile);

    fetch("/api/files/list")
      .then((r) => r.json())
      .then((data) => {
        setRecentFiles((data.files ?? []).slice(0, 5));
        setFileCount((data.files ?? []).length);
      });
  }, []);

  const used = profile?.storageUsedBytes ?? 0;
  const limit = profile?.user?.storage_limit_bytes ?? 1;
  const pct = Math.min(100, (used / limit) * 100);

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 14 }}>
          Chào buổi sáng,
        </div>
        <h1 style={{ margin: "4px 0 0", fontSize: 28 }}>
          {profile?.user?.username ?? "..."} 👋
        </h1>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div className="glass-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--text-secondary)" }}>
            CLOUD STORAGE
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }}>
            {formatBytes(used)}{" "}
            <span style={{ fontSize: 14, color: "var(--text-secondary)", fontWeight: 400 }}>
              / {formatBytes(limit)}
            </span>
          </div>
          <div className="progress-track" style={{ marginTop: 12 }}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 8 }}>
            Còn lại {formatBytes(Math.max(0, limit - used))}
          </div>
        </div>

        <div className="glass-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--text-secondary)" }}>
            FILES
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{fileCount}</div>
        </div>

        <div className="glass-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, letterSpacing: 1, color: "var(--text-secondary)" }}>
            FRIENDS
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>
            {profile?.friendCount ?? 0}
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontWeight: 600 }}>Recent files</div>
          <Link href="/files" style={{ fontSize: 13, color: "var(--accent-from)" }}>
            Xem tất cả
          </Link>
        </div>

        {recentFiles.length === 0 ? (
          <div style={{ color: "var(--text-secondary)", fontSize: 13, marginTop: 16 }}>
            Chưa có file nào. Lên trang Files để upload.
          </div>
        ) : (
          <div style={{ marginTop: 12 }}>
            {recentFiles.map((f) => (
              <div
                key={f.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "10px 0",
                  borderTop: "1px solid var(--border)",
                  fontSize: 14,
                }}
              >
                <span>{f.name}</span>
                <span style={{ color: "var(--text-secondary)" }}>{formatBytes(f.size_bytes)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
