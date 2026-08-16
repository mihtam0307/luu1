import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { createClient } from "@supabase/supabase-js";
import { getOAuthClient } from "@/lib/driveClient";
import { encryptSecret } from "@/lib/crypto";
import { requireOwner, AuthError } from "@/lib/auth";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: NextRequest) {
  try {
    await requireOwner();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const code = req.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.json({ error: "Thiếu code từ Google" }, { status: 400 });
  }

  const oauth2Client = getOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  if (!tokens.refresh_token) {
    // Xảy ra nếu acc này đã consent trước đó mà không có prompt=consent
    return NextResponse.json(
      { error: "Không nhận được refresh_token. Thu hồi quyền truy cập của app trong acc Google này rồi thử lại." },
      { status: 400 }
    );
  }

  // Lấy email của acc vừa connect
  const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
  const userInfo = await oauth2.userinfo.get();
  const email = userInfo.data.email!;

  // Tạo folder gốc "TPhatCloud" trên Drive của acc này để chứa toàn bộ file app quản lý
  const drive = google.drive({ version: "v3", auth: oauth2Client });
  const folder = await drive.files.create({
    requestBody: {
      name: "TPhatCloud",
      mimeType: "application/vnd.google-apps.folder",
    },
    fields: "id",
  });

  const about = await drive.about.get({ fields: "storageQuota" });
  const quotaTotal = Number(about.data.storageQuota?.limit ?? 16106127360);
  const quotaUsed = Number(about.data.storageQuota?.usage ?? 0);

  const { error } = await supabase.from("drive_accounts").upsert(
    {
      email,
      refresh_token: encryptSecret(tokens.refresh_token), // mã hoá trước khi lưu DB
      access_token: tokens.access_token,
      access_token_expires_at: tokens.expiry_date
        ? new Date(tokens.expiry_date).toISOString()
        : null,
      root_folder_id: folder.data.id,
      quota_total_bytes: quotaTotal,
      quota_used_bytes: quotaUsed,
      status: "active",
      last_synced_at: new Date().toISOString(),
    },
    { onConflict: "email" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    message: `Đã thêm ${email} vào Drive pool`,
    freeSpaceGB: ((quotaTotal - quotaUsed) / 1073741824).toFixed(2),
  });
}
