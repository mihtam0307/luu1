import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

// POST /api/auth/logout
export async function POST() {
  clearSessionCookie();
  return NextResponse.json({ message: "Đã đăng xuất" });
}
