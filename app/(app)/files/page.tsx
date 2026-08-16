"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type FileRow = {
  id: string;
  name: string;
  size_bytes: number;
  favorite: boolean;
  mime_type: string | null;
};

type FolderRow = {
  id: string;
  name: string;
};

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

export default function FilesPage() {
  const [files, setFiles] = useState<FileRow[]>([]);
  const [folders, setFolders] = useState<FolderRow[]>([]);
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState<{ name: string; pct: number }[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/files/list");
    const data = await res.json();
    setFiles(data.files ?? []);
    setFolders(data.folders ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  async function handleUpload(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    for (const file of Array.from(fileList)) {
      setUploading((prev) => [...prev, { name: file.name, pct: 0 }]);

      const formData = new FormData();
      formData.append("file", file);

      try {
        const res = await fetch("/api/files/upload", { method: "POST", body: formData });
        const data = await res.json();

        if (!res.ok) {
          showToast(`Lỗi upload ${file.name}: ${data.error}`);
        } else {
          showToast(`✓ Upload thành công: ${file.name}`);
        }
      } catch {
        showToast(`Lỗi mạng khi upload ${file.name}`);
      } finally {
        setUploading((prev) => prev.filter((u) => u.name !== file.name));
      }
    }

    load();
  }

  async function toggleFavorite(file: FileRow) {
    await fetch(`/api/files/${file.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorite: !file.favorite }),
    });
    load();
  }

  async function trashFile(file: FileRow) {
    await fetch(`/api/files/${file.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trashed: true }),
    });
    showToast(`Đã chuyển ${file.name} vào thùng rác`);
    load();
  }

  async function createFolder() {
    const name = prompt("Tên thư mục:");
    if (!name) return;
    await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    load();
  }

  const filteredFiles = files.filter((f) => f.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <h1 style={{ fontSize: 22, margin: 0 }}>CLOUD STORAGE</h1>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn-ghost" onClick={createFolder}>
            + Thư mục
          </button>
          <button className="btn-primary" onClick={() => fileInputRef.current?.click()}>
            + Upload
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            onChange={(e) => handleUpload(e.target.files)}
          />
        </div>
      </div>

      <input
        className="input-field"
        placeholder="⌕  Tìm kiếm file..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ marginBottom: 20 }}
      />

      {folders.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
            gap: 12,
            marginBottom: 20,
          }}
        >
          {folders.map((folder) => (
            <div key={folder.id} className="glass-card" style={{ padding: 16, textAlign: "center" }}>
              <div style={{ fontSize: 28 }}>📁</div>
              <div style={{ fontSize: 13, marginTop: 6 }}>{folder.name}</div>
            </div>
          ))}
        </div>
      )}

      <div className="glass-card" style={{ padding: 8 }}>
        {filteredFiles.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)", fontSize: 14 }}>
            Chưa có file nào ở đây. Nhấn "+ Upload" để bắt đầu.
          </div>
        ) : (
          filteredFiles.map((file) => (
            <div
              key={file.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 12px",
                borderBottom: "1px solid var(--border)",
                fontSize: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <span>📄</span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {file.name}
                </span>
                <span style={{ color: "var(--text-secondary)", fontSize: 12, flexShrink: 0 }}>
                  {formatBytes(file.size_bytes)}
                </span>
              </div>

              <div style={{ display: "flex", gap: 14, flexShrink: 0 }}>
                <button
                  onClick={() => toggleFavorite(file)}
                  style={{ background: "none", border: "none", color: file.favorite ? "#facc15" : "var(--text-secondary)" }}
                  aria-label="Yêu thích"
                >
                  {file.favorite ? "★" : "☆"}
                </button>
                <a
                  href={`/api/files/${file.id}/download`}
                  style={{ color: "var(--text-secondary)" }}
                  aria-label="Tải xuống"
                >
                  ↓
                </a>
                <button
                  onClick={() => trashFile(file)}
                  style={{ background: "none", border: "none", color: "var(--danger)" }}
                  aria-label="Xoá"
                >
                  ×
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {uploading.length > 0 && (
        <div
          className="glass-card"
          style={{ position: "fixed", bottom: 24, right: 24, width: 260, padding: 16, zIndex: 60 }}
        >
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
            Upload · {uploading.length}
          </div>
          {uploading.map((u) => (
            <div key={u.name} style={{ fontSize: 12, marginBottom: 6, color: "var(--text-secondary)" }}>
              {u.name}
            </div>
          ))}
        </div>
      )}

      {toast && (
        <div
          className="toast glass-card"
          style={{
            position: "fixed",
            bottom: 24,
            left: "50%",
            transform: "translateX(-50%)",
            padding: "10px 18px",
            fontSize: 13,
            zIndex: 70,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
