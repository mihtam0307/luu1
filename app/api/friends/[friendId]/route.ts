import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser, AuthError } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// DELETE /api/friends/:friendId
export async function DELETE(_req: NextRequest, { params }: { params: { friendId: string } }) {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const { data: target } = await supabase
    .from("app_users")
    .select("role")
    .eq("id", params.friendId)
    .single();

  // Giữ đúng thiết kế gốc: không ai được xoá Owner khỏi danh sách bạn bè
  if (target?.role === "OWNER") {
    return NextResponse.json({ error: "Không thể xoá Owner khỏi danh sách bạn bè" }, { status: 403 });
  }

  await supabase
    .from("friendships")
    .delete()
    .or(
      `and(user_id.eq.${session.userId},friend_id.eq.${params.friendId}),and(user_id.eq.${params.friendId},friend_id.eq.${session.userId})`
    );

  return NextResponse.json({ message: "Đã xoá bạn bè" });
}
