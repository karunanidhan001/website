import type { NextResponse } from "next/server";

// Shared between the auth route handlers and middleware.ts — keep this the one
// place that names the refresh-token cookie.
export const REFRESH_TOKEN_COOKIE = "wa_rt";

// Cognito refresh tokens on the app client last 30 days; the cookie
// expiring slightly before that just means we fall back to a normal
// login instead of a silent refresh.
export const REFRESH_TOKEN_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

/**
 * httpOnly: no script can read it. Secure: always (browsers allow Secure
 * cookies on http://localhost, so dev needs no exception). SameSite=Lax: a
 * cross-site POST never carries it, while following a link to the portal from
 * an email still lands signed in; the Origin check in middleware.ts covers the
 * cross-port case on localhost.
 */
const BASE = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/" };

export function setRefreshCookie(response: NextResponse, refreshToken: string): void {
  response.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken, { ...BASE, maxAge: REFRESH_TOKEN_COOKIE_MAX_AGE_SECONDS });
}

export function clearRefreshCookie(response: NextResponse): void {
  response.cookies.set(REFRESH_TOKEN_COOKIE, "", { ...BASE, maxAge: 0 });
}
