import { NextResponse } from "next/server";
import { passwordSignUp } from "@/lib/auth/password";
import { passwordErrorResponse, readBody } from "@/lib/auth/password-errors";

// POST /api/auth/password/signup { email, password } → { ok, userConfirmed }
// The app's own sign-up (backend /auth/signup). Cognito then emails a code.
export async function POST(request: Request) {
  const { email, password } = await readBody(request);
  if (!email || !email.includes("@") || !password) {
    return NextResponse.json({ error: "Enter an email and a password.", code: "invalid" }, { status: 400 });
  }
  try {
    const result = await passwordSignUp(email, password);
    return NextResponse.json({ ok: true, userConfirmed: Boolean(result.userConfirmed) });
  } catch (error) {
    return passwordErrorResponse(error);
  }
}
