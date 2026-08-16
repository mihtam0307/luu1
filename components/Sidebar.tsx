"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "⌂" },
  { href: "/files", label: "Files", icon: "▣" },
  { href: "/favorites", label: "Yêu thích", icon: "☆" },
  { href: "/friends", label: "Bạn bè", icon: "♧" },
  { href: "/trash", label: "Thùng rác", icon: "🗑" },
  { href: "/profile", label: "Profile", icon: "◎" },
  { href: "/support", label: "Hỗ trợ", icon: "?" },
];

export default function Sidebar({ username, role }: { username: string; role: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <>
      {/* Nút mở sidebar trên mobile */}
      <button
        onClick={() => setOpen(true)}
        className="btn-ghost"
        aria-label="Mở menu"
        style={{
          display: "none",
          position: "fixed",
          top: 16,
          left: 16,
          zIndex: 40,
          padding: "8px 12px",
        }}
        id="sidebar-toggle"
      >
        ☰
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            zIndex: 45,
          }}
          id="sidebar-overlay-backdrop"
        />
      )}

      <aside
        className={open ? "sidebar open" : "sidebar"}
        style={{
          width: 240,
          minHeight: "100vh",
          borderRight: "1px solid var(--border)",
          background: "var(--surface)",
          display: "flex",
          flexDirection: "column",
          padding: "24px 16px",
          position: "sticky",
          top: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 8px 24px" }}>
          <span style={{ fontSize: 20 }}>☁</span>
          <span style={{ fontWeight: 700, letterSpacing: 0.5 }}>TPHAT CLOUD</span>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 12px",
                  borderRadius: 10,
                  color: active ? "var(--text)" : "var(--text-secondary)",
                  background: active ? "var(--glass)" : "transparent",
                  fontSize: 14,
                }}
              >
                <span aria-hidden>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16, marginTop: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{username}</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{role}</div>
          <button
            onClick={handleLogout}
            className="btn-ghost"
            style={{ marginTop: 12, width: "100%", fontSize: 13 }}
          >
            Đăng xuất
          </button>
        </div>
      </aside>

      <style>{`
        @media (max-width: 860px) {
          #sidebar-toggle { display: inline-flex !important; }
          .sidebar {
            position: fixed !important;
            left: 0;
            top: 0;
            z-index: 50;
            transform: translateX(-100%);
            transition: transform 0.25s ease;
          }
          .sidebar.open {
            transform: translateX(0);
          }
        }
      `}</style>
    </>
  );
}
