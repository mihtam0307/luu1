import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { hashPassword, createSessionCookie } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function generateUid() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `TP-${s}`;
}

// POST /api/auth/register  { username, password }
export async function POST(req: NextRequest) {
  const { username, password } = await req.json();

  if (!username || !password || password.length < 6) {
    return NextResponse.json(
      { error: "Username và password (tối thiểu 6 ký tự) là bắt buộc" },
      { status: 400 }
    );
  }

  const { data: existing } = await supabase
    .from("app_users")
    .select("id")
    .eq("username", username)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ error: "Username đã tồn tại" }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);
  const uid = generateUid();

  const { data: user, error } = await supabase
    .from("app_users")
    .insert({ username, password_hash: passwordHash, uid, role: "USER" })
    .select("id, username, uid, role")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await createSessionCookie({ userId: user.id, username: user.username, role: user.role });

  return NextResponse.json({ user });
}
