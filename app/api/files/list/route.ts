import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser, AuthError } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// GET /api/files/list?folderId=xxx&favorite=true&trashed=false
export async function GET(req: NextRequest) {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const folderId = req.nextUrl.searchParams.get("folderId");
  const favoriteOnly = req.nextUrl.searchParams.get("favorite") === "true";
  const trashed = req.nextUrl.searchParams.get("trashed") === "true";

  let query = supabase
    .from("files")
    .select("*")
    .eq("user_id", session.userId)
    .eq("trashed", trashed)
    .order("created_at", { ascending: false });

  if (favoriteOnly) query = query.eq("favorite", true);
  if (folderId) query = query.eq("folder_id", folderId);
  else if (!favoriteOnly) query = query.is("folder_id", null); // gốc

  const [{ data: files, error: filesErr }, { data: folders, error: foldersErr }] = await Promise.all([
    query,
    supabase
      .from("folders")
      .select("*")
      .eq("user_id", session.userId)
      .eq(folderId ? "parent_id" : "parent_id", folderId ?? null),
  ]);

  if (filesErr || foldersErr) {
    return NextResponse.json({ error: (filesErr || foldersErr)!.message }, { status: 500 });
  }

  const used = files ? files.reduce((s, f) => s + f.size_bytes, 0) : 0;

  return NextResponse.json({ files, folders, currentFolderUsageBytes: used });
}
