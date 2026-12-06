import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CognitoTokenError, cognitoConfig, refreshTokens, userFromIdToken } from "@/lib/auth/cognito";
import { METHOD_COOKIE, REFRESH_COOKIE, clearSessionCookies } from "@/lib/auth/cookies";
import { AuthApiError, passwordRefresh } from "@/lib/auth/password";

// POST /api/auth/refresh → { accessToken, expiresIn, user: { email, name } }
// Swaps the httpOnly refresh cookie for a short-lived access token. Called on
// every page load (the access token lives in memory only) and before expiry.
// Each session is refreshed the way its own sign-in does it (see METHOD_COOKIE).
export async function POST() {
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const method = jar.get(METHOD_COOKIE)?.value === "password" ? "password" : "hosted";

  try {
    const tokens =
      method === "password"
        ? await passwordRefresh(refreshToken).then((t) => ({ access_token: t.accessToken, id_token: t.idToken, expires_in: t.expiresIn }))
        : await refreshTokens(cognitoConfig(), refreshToken);
    return NextResponse.json({
      accessToken: tokens.access_token,
      expiresIn: tokens.expires_in,
      user: userFromIdToken(tokens.id_token),
    });
  } catch (error) {
    // Expired or revoked (Hosted UI: invalid_grant; backend: 401): the session
    // is over, so drop the cookies and middleware stops treating this browser
    // as signed in. Anything else (service unreachable) keeps them so a retry
    // can still work.
    const dead =
      (error instanceof CognitoTokenError && error.code === "invalid_grant") ||
      (error instanceof AuthApiError && (error.status === 401 || error.status === 400));
    const response = NextResponse.json(
      { error: dead ? "Your session has ended" : "Can't reach the sign-in service" },
      { status: dead ? 401 : 502 },
    );
    if (dead) clearSessionCookies(response);
    return response;
  }
}
