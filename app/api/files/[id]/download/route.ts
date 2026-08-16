import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDriveClientFor } from "@/lib/driveClient";
import { requireUser, AuthError } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// GET /api/files/:id/download
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const { data: fileRow, error } = await supabase
    .from("files")
    .select("*")
    .eq("id", params.id)
    .single();

  if (error || !fileRow) {
    return NextResponse.json({ error: "File không tồn tại" }, { status: 404 });
  }

  // Chỉ chủ sở hữu (hoặc OWNER) mới được tải — thay cho rule cũ "file.username === current.username"
  if (fileRow.user_id !== session.userId && session.role !== "OWNER") {
    return NextResponse.json({ error: "Không có quyền tải file này" }, { status: 403 });
  }

  const { drive } = await getDriveClientFor(fileRow.drive_account_id);
  const driveRes = await drive.files.get(
    { fileId: fileRow.drive_file_id, alt: "media" },
    { responseType: "stream" }
  );

  return new NextResponse(driveRes.data as any, {
    headers: {
      "Content-Type": fileRow.mime_type || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(fileRow.name)}"`,
    },
  });
}
