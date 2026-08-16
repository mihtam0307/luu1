import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { pickDriveForUpload, adjustQuotaCache } from "@/lib/drivePool";
import { getDriveClientFor } from "@/lib/driveClient";
import { requireUser, AuthError } from "@/lib/auth";
import { Readable } from "stream";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// POST /api/files/upload  (multipart/form-data: file, folderId?)
// userId KHÔNG còn nhận từ client — lấy từ session để tránh giả mạo upload hộ người khác
export async function POST(req: NextRequest) {
  let session;
  try {
    session = await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
  const userId = session.userId;

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const folderId = (formData.get("folderId") as string | null) || null;

  if (!file) {
    return NextResponse.json({ error: "Thiếu file" }, { status: 400 });
  }

  // 1. Kiểm tra quota riêng của user trong TPhat Cloud (không phải quota Drive thật)
  const { data: user } = await supabase
    .from("app_users")
    .select("storage_limit_bytes")
    .eq("id", userId)
    .single();
  if (!user) return NextResponse.json({ error: "User không tồn tại" }, { status: 404 });

  const { data: userFiles } = await supabase
    .from("files")
    .select("size_bytes")
    .eq("user_id", userId)
    .eq("trashed", false);
  const currentUsed = (userFiles ?? []).reduce((s, f) => s + f.size_bytes, 0);

  if (currentUsed + file.size > user.storage_limit_bytes) {
    return NextResponse.json({ error: "Vượt hạn mức lưu trữ của tài khoản" }, { status: 413 });
  }

  // 2. Chọn 1 Drive trong pool đủ chỗ
  let driveAccount;
  try {
    driveAccount = await pickDriveForUpload(file.size);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 507 }); // 507 Insufficient Storage
  }

  // 3. Upload file thật lên Drive của acc đó, trong folder gốc TPhatCloud
  const { drive } = await getDriveClientFor(driveAccount.id);
  const buffer = Buffer.from(await file.arrayBuffer());
  const stream = Readable.from(buffer);

  const uploaded = await drive.files.create({
    requestBody: {
      name: file.name,
      parents: driveAccount.root_folder_id ? [driveAccount.root_folder_id] : undefined,
    },
    media: {
      mimeType: file.type || "application/octet-stream",
      body: stream,
    },
    fields: "id",
  });

  // 4. Lưu metadata + cập nhật quota cache của Drive đó
  const { data: saved, error } = await supabase
    .from("files")
    .insert({
      user_id: userId,
      folder_id: folderId,
      name: file.name,
      size_bytes: file.size,
      mime_type: file.type,
      drive_account_id: driveAccount.id,
      drive_file_id: uploaded.data.id,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await adjustQuotaCache(driveAccount.id, file.size);

  return NextResponse.json({ file: saved, storedOn: driveAccount.email });
}
