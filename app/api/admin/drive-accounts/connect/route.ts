import { NextResponse } from "next/server";
import { getOAuthClient } from "@/lib/driveClient";
import { requireOwner, AuthError } from "@/lib/auth";

// GET /api/admin/drive-accounts/connect
export async function GET() {
  try {
    await requireOwner();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }

  const oauth2Client = getOAuthClient();

  const url = oauth2Client.generateAuthUrl({
    access_type: "offline", // bắt buộc để nhận refresh_token
    prompt: "consent",      // bắt buộc để luôn nhận refresh_token kể cả acc đã từng consent
    scope: ["https://www.googleapis.com/auth/drive"],
  });

  return NextResponse.redirect(url);
}
