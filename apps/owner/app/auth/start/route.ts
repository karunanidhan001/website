import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl, cognitoConfig, createPkce, safeNext, type SignInMethod } from "@/lib/auth/cognito";
import { PKCE_COOKIE, PKCE_COOKIE_MAX_AGE_SECONDS } from "@/lib/auth/cookies";

// GET /auth/start?method=google|email&next=/renewals
// Starts one sign-in attempt: remembers the PKCE verifier and state in a
// short-lived httpOnly cookie, then sends the browser to Cognito.
export async function GET(request: NextRequest) {
  const config = cognitoConfig();
  const method: SignInMethod = request.nextUrl.searchParams.get("method") === "email" ? "email" : "google";
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const pkce = createPkce();

  const response = NextResponse.redirect(authorizeUrl(config, pkce, method));
  response.cookies.set(PKCE_COOKIE, JSON.stringify({ v: pkce.verifier, s: pkce.state, n: next }), {
    httpOnly: true,
    secure: config.appUrl.startsWith("https://"),
    // Lax, not Strict: the cookie must come back on Cognito's top-level
    // redirect to /auth/callback, which is a cross-site navigation.
    sameSite: "lax",
    path: "/auth",
    maxAge: PKCE_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}
