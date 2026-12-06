import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { REFRESH_TOKEN_COOKIE, clearRefreshCookie } from "@/lib/auth/cookies";
import { revokeRefreshToken } from "@/lib/auth/backend";

/**
 * POST /api/auth/logout → { ok }. Revokes the refresh token in Cognito (so a
 * copied cookie stops working too), then clears the cookie in this browser.
 */
export async function POST() {
  const refreshToken = (await cookies()).get(REFRESH_TOKEN_COOKIE)?.value;
  if (refreshToken) await revokeRefreshToken(refreshToken);
  const response = NextResponse.json({ ok: true });
  clearRefreshCookie(response);
  return response;
}
