import { google } from "googleapis";
import { createClient } from "@supabase/supabase-js";
import { decryptSecret } from "@/lib/crypto";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! // service role vì server tự quản token, không phải user
);

export function getOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI // vd: https://yourapp.com/api/admin/drive-accounts/callback
  );
}

/**
 * Trả về 1 Drive client đã auth sẵn cho 1 drive_account cụ thể.
 * Tự refresh access_token nếu hết hạn và lưu lại vào DB.
 */
export async function getDriveClientFor(driveAccountId: string) {
  const { data: acc, error } = await supabase
    .from("drive_accounts")
    .select("*")
    .eq("id", driveAccountId)
    .single();

  if (error || !acc) throw new Error("Drive account not found: " + driveAccountId);

  const oauth2Client = getOAuthClient();
  oauth2Client.setCredentials({
    refresh_token: decryptSecret(acc.refresh_token), // DB lưu bản mã hoá, giải mã khi dùng

    access_token: acc.access_token ?? undefined,
    expiry_date: acc.access_token_expires_at
      ? new Date(acc.access_token_expires_at).getTime()
      : undefined,
  });

  // googleapis tự refresh khi cần; lắng nghe token mới để lưu lại DB
  oauth2Client.on("tokens", async (tokens) => {
    if (tokens.access_token) {
      await supabase
        .from("drive_accounts")
        .update({
          access_token: tokens.access_token,
          access_token_expires_at: tokens.expiry_date
            ? new Date(tokens.expiry_date).toISOString()
            : null,
        })
        .eq("id", driveAccountId);
    }
  });

  const drive = google.drive({ version: "v3", auth: oauth2Client });
  return { drive, account: acc };
}

/**
 * Đồng bộ quota_used thật từ Google (about.get) — nên chạy định kỳ (cron) hoặc sau mỗi upload/delete lớn.
 */
export async function syncDriveQuota(driveAccountId: string) {
  const { drive } = await getDriveClientFor(driveAccountId);
  const about = await drive.about.get({ fields: "storageQuota" });
  const used = Number(about.data.storageQuota?.usage ?? 0);
  const limit = Number(about.data.storageQuota?.limit ?? 16106127360);

  await supabase
    .from("drive_accounts")
    .update({
      quota_used_bytes: used,
      quota_total_bytes: limit,
      last_synced_at: new Date().toISOString(),
      status: used >= limit * 0.98 ? "full" : "active",
    })
    .eq("id", driveAccountId);

  return { used, limit };
}
