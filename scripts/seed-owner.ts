/**
 * Seed tài khoản OWNER đầu tiên: username "TPhat".
 * Chạy 1 lần: npx tsx scripts/seed-owner.ts
 * Cần .env.local đã điền SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.
 *
 * Mật khẩu KHÔNG được lưu dạng chữ thường (plaintext) — chỉ hash bcrypt được ghi vào DB.
 */
import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
import "dotenv/config";

const OWNER_USERNAME = "TPhat";
const OWNER_PASSWORD = "1234570a"; // chỉ dùng để tạo hash lúc seed, không lưu lại chỗ nào khác
const OWNER_UID = "TP-OWNER01";

async function main() {
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data: existing } = await supabase
    .from("app_users")
    .select("id")
    .eq("username", OWNER_USERNAME)
    .maybeSingle();

  const passwordHash = await bcrypt.hash(OWNER_PASSWORD, 12);

  if (existing) {
    await supabase
      .from("app_users")
      .update({ password_hash: passwordHash, role: "OWNER" })
      .eq("id", existing.id);
    console.log(`Đã cập nhật mật khẩu + role OWNER cho "${OWNER_USERNAME}"`);
    return;
  }

  const { error } = await supabase.from("app_users").insert({
    username: OWNER_USERNAME,
    uid: OWNER_UID,
    password_hash: passwordHash,
    role: "OWNER",
    storage_limit_bytes: 107374182400, // 100GB cho Owner, tuỳ mày chỉnh
  });

  if (error) {
    console.error("Lỗi tạo Owner:", error.message);
    process.exit(1);
  }

  console.log(`Đã tạo tài khoản OWNER "${OWNER_USERNAME}" (UID: ${OWNER_UID})`);
}

main();
