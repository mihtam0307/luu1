import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser, AuthError } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// POST /api/folders  { name, parentId? }
export async function POST(req: NextRequest) {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const { name, parentId } = await req.json();
  if (!name || !name.trim()) {
    return NextResponse.json({ error: "Tên thư mục không được trống" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("folders")
    .insert({ user_id: session.userId, name: name.trim(), parent_id: parentId ?? null })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ folder: data });
}
