import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { syncDriveQuota } from "@/lib/driveClient";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// GET /api/cron/sync-quota
// Gọi định kỳ (Vercel Cron / cron-job.org) mỗi vài giờ để đồng bộ quota_used thật từ Google.
// Bảo vệ bằng header "Authorization: Bearer <CRON_SECRET>" — không cần session user thường.
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: accounts, error } = await supabase.from("drive_accounts").select("id, email");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const results = [];
  for (const acc of accounts ?? []) {
    try {
      const { used, limit } = await syncDriveQuota(acc.id);
      results.push({ email: acc.email, used, limit, ok: true });
    } catch (e: any) {
      results.push({ email: acc.email, ok: false, error: e.message });
    }
  }

  return NextResponse.json({ synced: results.length, results });
}
