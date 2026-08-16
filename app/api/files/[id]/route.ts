import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDriveClientFor } from "@/lib/driveClient";
import { adjustQuotaCache } from "@/lib/drivePool";
import { requireUser, AuthError } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function assertOwnership(fileId: string, session: { userId: string; role: string }) {
  const { data: fileRow } = await supabase.from("files").select("*").eq("id", fileId).single();
  if (!fileRow) return { fileRow: null, err: NextResponse.json({ error: "File không tồn tại" }, { status: 404 }) };
  if (fileRow.user_id !== session.userId && session.role !== "OWNER") {
    return { fileRow: null, err: NextResponse.json({ error: "Không có quyền với file này" }, { status: 403 }) };
  }
  return { fileRow, err: null };
}

// PATCH /api/files/:id  body: { trashed?: boolean, favorite?: boolean, folderId?: string }
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const { err } = await assertOwnership(params.id, session);
  if (err) return err;

  // Chỉ cho phép sửa các field an toàn — chặn user tự đổi user_id/drive_account_id của file
  const body = await req.json();
  const allowed = ["trashed", "favorite", "folder_id", "name"];
  const patch = Object.fromEntries(Object.entries(body).filter(([k]) => allowed.includes(k)));

  const { data, error } = await supabase
    .from("files")
    .update(patch)
    .eq("id", params.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ file: data });
}

// DELETE /api/files/:id  → xoá vĩnh viễn (thùng rác dùng PATCH trashed:true thay vì DELETE)
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const { fileRow, err } = await assertOwnership(params.id, session);
  if (err) return err;

  const { drive } = await getDriveClientFor(fileRow!.drive_account_id);
  await drive.files.delete({ fileId: fileRow.drive_file_id });

  await supabase.from("files").delete().eq("id", params.id);
  await adjustQuotaCache(fileRow.drive_account_id, -fileRow.size_bytes);

  return NextResponse.json({ message: "Đã xoá vĩnh viễn" });
}
