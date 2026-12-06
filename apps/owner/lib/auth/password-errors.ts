import { NextResponse } from "next/server";
import { AuthApiError } from "@/lib/auth/password";

/** What the forms branch on. The message is shown as is. */
export type PasswordErrorCode =
  | "bad_credentials"
  | "not_confirmed"
  | "exists"
  | "bad_code"
  | "expired_code"
  | "weak_password"
  | "too_many"
  | "invalid"
  | "unavailable";

/**
 * One place that turns backend / Cognito failures into a reason the form can
 * act on and a sentence a person can act on. Never echoes raw Cognito text.
 */
export function passwordErrorResponse(error: unknown): NextResponse {
  const status = error instanceof AuthApiError ? error.status : 503;
  const raw = error instanceof Error ? error.message : "";
  const [code, message, httpStatus] = classify(status, raw);
  return NextResponse.json({ error: message, code }, { status: httpStatus });
}

function classify(status: number, raw: string): [PasswordErrorCode, string, number] {
  if (/not confirmed/i.test(raw)) {
    return ["not_confirmed", "This email isn't verified yet. Enter the code we sent to it.", 403];
  }
  if (/expired/i.test(raw) && /code/i.test(raw)) {
    return ["expired_code", "That code has expired. Send a new one and use that.", 400];
  }
  if (/code/i.test(raw) && (status === 400 || /invalid|mismatch/i.test(raw))) {
    return ["bad_code", "That code doesn't match. Check the latest email and try again.", 400];
  }
  if (status === 409 || /already exists/i.test(raw)) {
    return ["exists", "There's already an account with this email. Sign in instead.", 409];
  }
  if (status === 429 || /too many|limit exceeded|attempts exceeded/i.test(raw)) {
    return ["too_many", "Too many attempts. Wait a few minutes, then try again.", 429];
  }
  if (/password/i.test(raw) && status === 400) {
    // The backend asks 8+ characters for new passwords (Cognito itself allows 6).
    return ["weak_password", "Use a password of at least 8 characters.", 400];
  }
  if (status === 401) {
    return ["bad_credentials", "That email and password don't match. Check both and try again.", 401];
  }
  if (status === 400 || status === 422) {
    return ["invalid", raw || "Check the details and try again.", 400];
  }
  return ["unavailable", "Can't reach WarAunty right now. Check your connection and try again.", 503];
}

/** Reads `{ email, … }` from a JSON body, trimmed; email lower-cased like the backend does. */
export async function readBody(request: Request): Promise<Record<string, string>> {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(body)) if (typeof value === "string") out[key] = value;
  if (out.email) out.email = out.email.trim().toLowerCase();
  if (out.code) out.code = out.code.replace(/\s+/g, "");
  return out;
}
