import { NextResponse } from "next/server";

/**
 * Server-side calls the auth route handlers make to the WarAunty API and to
 * Cognito. Only imported by route handlers.
 */

const TIMEOUT_MS = 10_000;

export function apiBase(): string {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");
  if (!/^https:\/\//.test(base)) throw new Error("NEXT_PUBLIC_API_BASE_URL must be an https URL");
  return base;
}

/** POST JSON to the API. Network failure / timeout → null (the caller answers 503). */
export async function postToApi(path: string, body: unknown): Promise<{ status: number; data: Record<string, unknown> } | null> {
  try {
    const response = await fetch(`${apiBase()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: response.status, data };
  } catch {
    return null;
  }
}

export const unreachable = () =>
  NextResponse.json({ error: "Can't reach the server. Check your connection and try again." }, { status: 503 });

/**
 * Turns a failed backend auth answer into one of a few fixed messages. The
 * raw text stays in the server log. The words "not confirmed" are kept on
 * purpose: lib/auth/errors.ts routes unverified accounts to the code step by them.
 */
export function authFailure(status: number, data: Record<string, unknown>): NextResponse {
  const raw = String(data.error ?? data.message ?? "");
  if (/not\s+confirmed/i.test(raw)) {
    return NextResponse.json({ error: "User is not confirmed." }, { status: 403 });
  }
  if (status === 429 || /too many|attempts exceeded|limit exceeded/i.test(raw)) {
    return NextResponse.json({ error: "Too many attempts. Wait a moment and try again." }, { status: 429 });
  }
  if ((status === 403 || status === 404) && /enterprise/i.test(raw)) {
    // A real WarAunty login that has no company behind it (e.g. an app user).
    return NextResponse.json(
      { error: "This account isn't registered as a company. Sign in with your company account, or register your company." },
      { status: 403 },
    );
  }
  if (status === 400 || status === 401 || status === 403 || status === 404 || status === 422) {
    return NextResponse.json({ error: "Incorrect email or password." }, { status: 401 });
  }
  console.error("[seller auth]", status, raw);
  return NextResponse.json({ error: "Something went wrong on our end. Please try again shortly." }, { status: 502 });
}

/**
 * Sign-out kills the refresh token in Cognito (otherwise it stays valid for 30
 * days to anyone holding a copy). Public API on the app client, which has
 * token revocation on; best effort, the cookie is cleared either way.
 */
export async function revokeRefreshToken(refreshToken: string): Promise<void> {
  const clientId = process.env.COGNITO_CLIENT_ID;
  const region = process.env.COGNITO_REGION || "ap-south-1";
  if (!clientId || !refreshToken) return;
  try {
    await fetch(`https://cognito-idp.${region}.amazonaws.com/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-amz-json-1.1",
        "X-Amz-Target": "AWSCognitoIdentityProviderService.RevokeToken",
      },
      body: JSON.stringify({ ClientId: clientId, Token: refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    console.warn("[seller auth] Couldn't revoke a refresh token at sign-out; it expires on its own.");
  }
}
