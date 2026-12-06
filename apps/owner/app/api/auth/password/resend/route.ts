import { NextResponse } from "next/server";
import { cognitoConfig } from "@/lib/auth/cognito";
import { resendSignUpCode } from "@/lib/auth/password";
import { passwordErrorResponse, readBody } from "@/lib/auth/password-errors";

// POST /api/auth/password/resend { email } → { ok }
// Sends a fresh verification code (Cognito ResendConfirmationCode).
export async function POST(request: Request) {
  const { email } = await readBody(request);
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter your email.", code: "invalid" }, { status: 400 });
  }
  try {
    await resendSignUpCode(cognitoConfig(), email);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return passwordErrorResponse(error);
  }
}
