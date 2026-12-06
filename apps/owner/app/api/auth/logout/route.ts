import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { cognitoConfig, logoutUrl, revokeRefreshToken } from "@/lib/auth/cognito";
import { METHOD_COOKIE, REFRESH_COOKIE, clearSessionCookies } from "@/lib/auth/cookies";
import { revokePasswordRefreshToken } from "@/lib/auth/password";

// POST /api/auth/logout → { logoutUrl }
// Revokes the refresh token and clears the cookies. A Google session also has a
// Hosted UI session to end, so the browser visits Cognito's logout first; an
// email + password session never touched the Hosted UI and goes straight back.
export async function POST() {
  const config = cognitoConfig();
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  const isPassword = jar.get(METHOD_COOKIE)?.value === "password";
  if (refreshToken) {
    if (isPassword) await revokePasswordRefreshToken(config, refreshToken);
    else await revokeRefreshToken(config, refreshToken);
  }
  const response = NextResponse.json({ logoutUrl: isPassword ? `${config.appUrl}/login` : logoutUrl(config) });
  clearSessionCookies(response);
  return response;
}
