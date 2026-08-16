import crypto from "crypto";

// ENCRYPTION_KEY phải là chuỗi hex 64 ký tự (32 bytes). Tạo bằng: openssl rand -hex 32
const KEY = Buffer.from(process.env.ENCRYPTION_KEY!, "hex");
const ALGO = "aes-256-gcm";

/**
 * Mã hoá 1 chuỗi (vd: refresh_token) trước khi lưu vào DB.
 * Trả về chuỗi dạng "iv:authTag:cipherText" (tất cả hex) để lưu gọn trong 1 cột text.
 */
export function encryptSecret(plainText: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/** Giải mã chuỗi đã lưu trong DB về lại refresh_token gốc để gọi Google API. */
export function decryptSecret(payload: string): string {
  const [ivHex, authTagHex, dataHex] = payload.split(":");
  if (!ivHex || !authTagHex || !dataHex) {
    throw new Error("Payload mã hoá không hợp lệ");
  }
  const decipher = crypto.createDecipheriv(ALGO, KEY, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
