import { NextResponse } from "next/server";
import { confirmSignUp } from "@/lib/auth/password";
import { passwordErrorResponse, readBody } from "@/lib/auth/password-errors";

// POST /api/auth/password/confirm { email, code } → { ok }
// Backend /auth/confirm, with the code Cognito emailed after sign-up.
export async function POST(request: Request) {
  const { email, code } = await readBody(request);
  if (!email || !code) {
    return NextResponse.json({ error: "Enter the code from the email.", code: "invalid" }, { status: 400 });
  }
  try {
    await confirmSignUp(email, code);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return passwordErrorResponse(error);
  }
}
