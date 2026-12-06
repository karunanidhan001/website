import type { NextResponse } from "next/server";

// The one place that names this site's cookies.
//
// Both websites run on localhost in development, and browsers do NOT scope
// cookies by port — localhost:3000 and localhost:3001 share one cookie jar. So
// these names must never collide with the seller site's (`wa_rt`): signing out
// of one site would otherwise sign you out of the other, or worse, hand one
// site the other's session.
export const REFRESH_COOKIE = "wo_rt";

/** PKCE verifier + state for one sign-in attempt, between /auth/start and /auth/callback. */
export const PKCE_COOKIE = "wo_pkce";

// Cognito's refresh token lives 30 days (infra/terraform/main.tf). The cookie
// ending first just means a normal sign-in instead of a silent one.
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

/** Long enough to choose a Google account; short enough that a stale attempt dies. */
export const PKCE_COOKIE_MAX_AGE_SECONDS = 10 * 60;

/**
 * How the session in `wo_rt` was started, because the two kinds of refresh token
 * are refreshed the way their own flow does it:
 *   "hosted"   → Google / Hosted UI → Cognito's /oauth2/token (absent = this, for
 *                sessions started before the cookie existed)
 *   "password" → email + password through the backend's /auth/login → the
 *                backend's /auth/refresh, exactly as the Android app does
 */
export const METHOD_COOKIE = "wo_m";
export type SessionMethod = "hosted" | "password";

/** Starts a session: the refresh token and its method, httpOnly, on every path. */
export function setSessionCookies(
  response: NextResponse,
  refreshToken: string,
  method: SessionMethod,
  secure: boolean,
): void {
  const options = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    // "/" so middleware sees it on every page.
    path: "/",
    maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
  };
  response.cookies.set(REFRESH_COOKIE, refreshToken, options);
  response.cookies.set(METHOD_COOKIE, method, options);
}

export function clearSessionCookies(response: NextResponse): void {
  response.cookies.delete(REFRESH_COOKIE);
  response.cookies.delete(METHOD_COOKIE);
}
