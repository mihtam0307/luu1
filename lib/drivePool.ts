import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export type DriveAccount = {
  id: string;
  email: string;
  quota_total_bytes: number;
  quota_used_bytes: number;
  status: string;
  root_folder_id: string | null;
};

/**
 * Chọn 1 Drive account trong pool đủ chỗ cho file size `fileSizeBytes`.
 * Chiến lược: round-robin trong nhóm các acc đủ chỗ, ưu tiên acc lâu chưa được dùng
 * (tránh dồn traffic vào 1 acc gây nghi ngờ / rate limit).
 */
export async function pickDriveForUpload(fileSizeBytes: number): Promise<DriveAccount> {
  const { data: candidates, error } = await supabase
    .from("drive_accounts")
    .select("*")
    .eq("status", "active")
    .order("last_synced_at", { ascending: true, nullsFirst: true });

  if (error) throw error;
  if (!candidates || candidates.length === 0) {
    throw new Error("POOL_EMPTY: Chưa có Drive account nào trong pool");
  }

  const usable = candidates.filter(
    (a) => a.quota_total_bytes - a.quota_used_bytes >= fileSizeBytes
  );

  if (usable.length === 0) {
    throw new Error("POOL_FULL: Không còn Drive nào đủ chỗ trống, cần thêm acc mới");
  }

  // usable đã sort theo lâu chưa dùng -> round robin tự nhiên
  return usable[0] as DriveAccount;
}

/**
 * Cập nhật cache quota_used sau khi upload/xoá file, tránh phải gọi Drive API mỗi lần.
 * (Đồng bộ chính xác 100% vẫn nên chạy syncDriveQuota() định kỳ qua cron.)
 */
export async function adjustQuotaCache(driveAccountId: string, deltaBytes: number) {
  const { data: acc } = await supabase
    .from("drive_accounts")
    .select("quota_used_bytes, quota_total_bytes")
    .eq("id", driveAccountId)
    .single();

  if (!acc) return;

  const newUsed = Math.max(0, acc.quota_used_bytes + deltaBytes);
  const status = newUsed >= acc.quota_total_bytes * 0.98 ? "full" : "active";

  await supabase
    .from("drive_accounts")
    .update({ quota_used_bytes: newUsed, status })
    .eq("id", driveAccountId);
}

/** Tổng dung lượng còn trống của toàn pool — dùng cho dashboard admin */
export async function getPoolSummary() {
  const { data } = await supabase.from("drive_accounts").select("*");
  if (!data) return { totalBytes: 0, usedBytes: 0, freeBytes: 0, accounts: 0 };

  const totalBytes = data.reduce((s, a) => s + a.quota_total_bytes, 0);
  const usedBytes = data.reduce((s, a) => s + a.quota_used_bytes, 0);

  return {
    totalBytes,
    usedBytes,
    freeBytes: totalBytes - usedBytes,
    accounts: data.length,
  };
}
