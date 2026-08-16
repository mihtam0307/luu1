import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyPassword, createSessionCookie } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// POST /api/auth/login  { username, password }
export async function POST(req: NextRequest) {
  const { username, password } = await req.json();

  const { data: user } = await supabase
    .from("app_users")
    .select("id, username, uid, role, password_hash")
    .eq("username", username)
    .maybeSingle();

  // Không tiết lộ "sai username" hay "sai password" riêng biệt — tránh dò username
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json({ error: "Sai username hoặc password" }, { status: 401 });
  }

  await createSessionCookie({ userId: user.id, username: user.username, role: user.role });

  return NextResponse.json({
    user: { id: user.id, username: user.username, uid: user.uid, role: user.role },
  });
}
