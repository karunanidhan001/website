import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, clearSession, revokeSession } from "@/lib/backend";

// POST /api/logout → { ok }. Revokes the refresh token in Cognito (so a copy of
// the cookie stops working too), then clears the cookie on this computer.
export async function POST() {
  const refreshToken = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (refreshToken) await revokeSession(refreshToken);
  return clearSession(NextResponse.json({ ok: true }));
}
