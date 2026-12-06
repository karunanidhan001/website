import { NextResponse } from "next/server";
import { cognitoConfig } from "@/lib/auth/cognito";
import { setSessionCookies } from "@/lib/auth/cookies";
import { passwordLogin } from "@/lib/auth/password";
import { passwordErrorResponse, readBody } from "@/lib/auth/password-errors";

// POST /api/auth/password/login { email, password } → { ok }
// The app's own sign-in (backend /auth/login). Only the refresh token is kept,
// in the httpOnly cookie; the page then navigates and SessionProvider asks
// /api/auth/refresh for an access token, like after Google.
export async function POST(request: Request) {
  const { email, password } = await readBody(request);
  if (!email || !email.includes("@") || !password) {
    return NextResponse.json({ error: "Enter your email and password.", code: "invalid" }, { status: 400 });
  }
  try {
    const result = await passwordLogin(email, password);
    if (!result.refreshToken) throw new Error("No session returned");
    const response = NextResponse.json({ ok: true });
    setSessionCookies(response, result.refreshToken, "password", cognitoConfig().appUrl.startsWith("https://"));
    return response;
  } catch (error) {
    return passwordErrorResponse(error);
  }
}
