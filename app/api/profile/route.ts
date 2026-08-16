import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser, AuthError } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// GET /api/profile — thông tin + dung lượng đã dùng của chính mình
export async function GET() {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const { data: user, error } = await supabase
    .from("app_users")
    .select("id, username, uid, role, bio, link, storage_limit_bytes, created_at")
    .eq("id", session.userId)
    .single();

  if (error || !user) return NextResponse.json({ error: "Không tìm thấy user" }, { status: 404 });

  const { data: files } = await supabase
    .from("files")
    .select("size_bytes")
    .eq("user_id", session.userId)
    .eq("trashed", false);

  const storageUsedBytes = (files ?? []).reduce((s, f) => s + f.size_bytes, 0);

  const { count: friendCount } = await supabase
    .from("friendships")
    .select("*", { count: "exact", head: true })
    .eq("user_id", session.userId);

  return NextResponse.json({ user, storageUsedBytes, friendCount: friendCount ?? 0 });
}

// PATCH /api/profile  { bio?, link? }
export async function PATCH(req: NextRequest) {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const body = await req.json();
  const allowed = ["bio", "link"];
  const patch = Object.fromEntries(Object.entries(body).filter(([k]) => allowed.includes(k)));

  const { data, error } = await supabase
    .from("app_users")
    .update(patch)
    .eq("id", session.userId)
    .select("id, username, uid, role, bio, link")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ user: data });
}
