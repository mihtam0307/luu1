import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser, AuthError } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// GET /api/friends — danh sách bạn bè của user hiện tại
export async function GET() {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const { data, error } = await supabase
    .from("friendships")
    .select("friend_id, app_users!friendships_friend_id_fkey(id, username, uid, role, bio)")
    .eq("user_id", session.userId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ friends: (data ?? []).map((r: any) => r.app_users) });
}

// POST /api/friends  { identifier }  — identifier là username hoặc UID
export async function POST(req: NextRequest) {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const { identifier } = await req.json();
  if (!identifier) return NextResponse.json({ error: "Thiếu username hoặc UID" }, { status: 400 });

  const { data: target } = await supabase
    .from("app_users")
    .select("id, username, uid")
    .or(`username.eq.${identifier},uid.eq.${identifier}`)
    .maybeSingle();

  if (!target) return NextResponse.json({ error: "Không tìm thấy người dùng" }, { status: 404 });
  if (target.id === session.userId) {
    return NextResponse.json({ error: "Không thể kết bạn với chính mình" }, { status: 400 });
  }

  // Kết bạn 2 chiều — cả hai đều thấy nhau trong danh sách
  const { error } = await supabase.from("friendships").upsert(
    [
      { user_id: session.userId, friend_id: target.id },
      { user_id: target.id, friend_id: session.userId },
    ],
    { onConflict: "user_id,friend_id" }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ friend: target });
}
