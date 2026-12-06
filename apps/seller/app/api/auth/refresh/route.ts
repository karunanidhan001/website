import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { REFRESH_TOKEN_COOKIE, clearRefreshCookie } from "@/lib/auth/cookies";
import { postToApi, unreachable } from "@/lib/auth/backend";

/**
 * POST /api/auth/refresh → { accessToken, expiresIn }, from the wa_rt cookie.
 * Only a refusal from the backend (4xx: expired or revoked token) clears the
 * cookie; a network blip or a 5xx keeps it, so nobody is signed out by an outage.
 */
export async function POST() {
  const refreshToken = (await cookies()).get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken) return NextResponse.json({ error: "No session to refresh" }, { status: 401 });

  const result = await postToApi("/auth/refresh", { refreshToken });
  if (!result) return unreachable();

  if (result.status >= 400 && result.status < 500) {
    const response = NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401 });
    clearRefreshCookie(response);
    return response;
  }
  if (result.status < 200 || result.status >= 300 || typeof result.data.accessToken !== "string") {
    console.error("[seller auth] refresh failed", result.status);
    return NextResponse.json({ error: "Something went wrong on our end. Please try again shortly." }, { status: 502 });
  }

  return NextResponse.json({ accessToken: result.data.accessToken, expiresIn: result.data.expiresIn });
}
