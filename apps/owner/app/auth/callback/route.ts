import { NextResponse, type NextRequest } from "next/server";
import { cognitoConfig, exchangeCode, safeNext } from "@/lib/auth/cognito";
import { PKCE_COOKIE, setSessionCookies } from "@/lib/auth/cookies";

// GET /auth/callback?code=…&state=…   (or ?error=… when the user backs out)
// Cognito sends the browser here after sign-in. The code is exchanged for
// tokens server to server; only the refresh token is kept, in an httpOnly
// cookie. The browser asks /api/auth/refresh for an access token on load.
export async function GET(request: NextRequest) {
  const config = cognitoConfig();
  const params = request.nextUrl.searchParams;
  const toLogin = (reason: string) => {
    const response = NextResponse.redirect(new URL(`/login?error=${reason}`, config.appUrl));
    response.cookies.delete({ name: PKCE_COOKIE, path: "/auth" });
    return response;
  };

  if (params.get("error")) {
    // Cancelled at Google's chooser, or Cognito refused the account.
    return toLogin(params.get("error") === "access_denied" ? "cancelled" : "denied");
  }

  let attempt: { v?: string; s?: string; n?: string } = {};
  try {
    attempt = JSON.parse(request.cookies.get(PKCE_COOKIE)?.value ?? "{}");
  } catch {
    attempt = {};
  }
  const code = params.get("code");
  // The state must match the one this browser started with — otherwise this
  // callback was not initiated here (CSRF / a stale or replayed link).
  if (!code || !attempt.v || !attempt.s || params.get("state") !== attempt.s) {
    return toLogin("expired");
  }

  let refreshToken: string | undefined;
  try {
    refreshToken = (await exchangeCode(config, code, attempt.v)).refresh_token;
  } catch {
    return toLogin("failed");
  }
  if (!refreshToken) return toLogin("failed");

  const response = NextResponse.redirect(new URL(safeNext(attempt.n), config.appUrl));
  response.cookies.delete({ name: PKCE_COOKIE, path: "/auth" });
  setSessionCookies(response, refreshToken, "hosted", config.appUrl.startsWith("https://"));
  return response;
}
