import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import type { EnterpriseProfile } from "@warraunty/core/types";
import { ADMIN_COOKIE } from "@/lib/cookie";

export { ADMIN_COOKIE };

/**
 * Server-side half of the admin site. The browser never sees a token: the
 * refresh token sits in an httpOnly cookie, and every action goes through one
 * of this app's route handlers, which turns it into an access token and calls
 * the WarAunty API: the same routes `apps/seller/scripts/approve-company.mjs`
 * uses (/auth/login, /auth/refresh, /enterprise/admin/companies/…).
 */

const COOKIE_MAX_AGE_SECONDS = 8 * 60 * 60; // a working day; sign in again tomorrow
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * `publicMessage` is shown to the admin only when we wrote it. Text that came
 * back from the API stays in the server log (see errorResponse).
 */
export class BackendError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly publicMessage?: string,
  ) {
    super(message);
  }
}

function apiBase(): string {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");
  if (!/^https:\/\//.test(base)) throw new Error("NEXT_PUBLIC_API_BASE_URL must be an https URL in apps/admin/.env.local");
  return base;
}

export async function backend<T>(
  method: "GET" | "POST",
  path: string,
  { token, body }: { token?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new BackendError("fetch failed", 503, "Can't reach the WarAunty API. Check your internet connection.");
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string; message?: string };
  if (!response.ok) {
    throw new BackendError(`${method} ${path}: ${data.error || data.message || response.status}`, response.status);
  }
  return data;
}

/**
 * The one email allowed to sign in here (ADMIN_EMAIL in .env.local), lower-cased.
 * Empty when unset, and then nobody gets in: the check fails closed.
 */
export function allowedAdminEmail(): string {
  return (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
}

export function login(email: string, password: string) {
  return backend<{ accessToken: string; refreshToken: string; email?: string }>("POST", "/auth/login", {
    body: { email, password },
  });
}

export function listPending(token: string) {
  return backend<{ items?: EnterpriseProfile[] }>("GET", "/enterprise/admin/companies/pending", { token });
}

export function setSessionCookie(response: NextResponse, refreshToken: string): void {
  response.cookies.set(ADMIN_COOKIE, refreshToken, {
    httpOnly: true,
    // Strict: only this site's own pages can send a request that carries it.
    sameSite: "strict",
    // Browsers treat http://localhost as a secure context, so Secure cookies work here.
    secure: true,
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}

function clearSession(response: NextResponse): NextResponse {
  response.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, sameSite: "strict", secure: true, path: "/", maxAge: 0 });
  return response;
}

/**
 * The email in an ID token. The token comes straight from the backend over
 * HTTPS in reply to our own refresh call, never from the browser, so reading
 * its payload without re-verifying the signature is safe here.
 */
function emailFromIdToken(idToken: string | undefined): string {
  try {
    const payload = JSON.parse(Buffer.from((idToken ?? "").split(".")[1] ?? "", "base64url").toString("utf8")) as {
      email?: unknown;
    };
    return typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  } catch {
    return "";
  }
}

/**
 * Runs `action` with a fresh access token from the session cookie and returns
 * its result as JSON. Every call re-checks that the session still belongs to
 * ADMIN_EMAIL (from the ID token the refresh returns), so changing ADMIN_EMAIL
 * ends other sessions at once. Failures become a JSON error the page can show;
 * a dead or foreign session also clears the cookie.
 */
export async function withAdmin(action: (token: string) => Promise<unknown>): Promise<NextResponse> {
  const allowed = allowedAdminEmail();
  if (!allowed) return misconfigured();
  const refreshToken = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!refreshToken) return NextResponse.json({ error: "Sign in again.", code: "signed_out" }, { status: 401 });

  let token: string;
  try {
    const refreshed = await backend<{ accessToken: string; idToken?: string }>("POST", "/auth/refresh", {
      body: { refreshToken },
    });
    if (emailFromIdToken(refreshed.idToken) !== allowed) {
      return clearSession(
        NextResponse.json({ error: `Only ${allowed} can use this site. Sign in again.`, code: "signed_out" }, { status: 401 }),
      );
    }
    token = refreshed.accessToken;
  } catch (error) {
    if (error instanceof BackendError && error.status === 503) return errorResponse(error);
    return clearSession(
      NextResponse.json({ error: "Your session has ended. Sign in again.", code: "signed_out" }, { status: 401 }),
    );
  }

  try {
    return NextResponse.json(await action(token));
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * Sign-out kills the refresh token in Cognito (it's valid for 30 days
 * otherwise), then the cookie is cleared regardless. Best effort: if Cognito
 * can't be reached, the token still dies when it expires.
 */
export async function revokeSession(refreshToken: string): Promise<void> {
  const clientId = process.env.COGNITO_CLIENT_ID;
  const region = process.env.COGNITO_REGION || process.env.AWS_REGION || "ap-south-1";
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
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    console.warn("[admin] Couldn't revoke the refresh token at sign-out; it expires on its own.");
  }
}

export { clearSession };

export function misconfigured(): NextResponse {
  return NextResponse.json(
    { error: "ADMIN_EMAIL isn't set in apps/admin/.env.local, so nobody can sign in. Set it and restart.", code: "misconfigured" },
    { status: 500 },
  );
}

/**
 * The one place errors become responses. Messages are ours: raw API or AWS
 * text goes to the server log only, never to the browser.
 */
export function errorResponse(error: unknown): NextResponse {
  const status = error instanceof BackendError ? error.status : 500;
  if (status === 403) {
    return NextResponse.json(
      { error: "This account isn't a WarAunty admin, so it can't see or decide approvals.", code: "not_admin" },
      { status: 403 },
    );
  }
  if (status === 409) {
    return NextResponse.json(
      { error: "This company can't be decided right now. Someone may have decided it already. Refresh the list.", code: "conflict" },
      { status: 409 },
    );
  }
  if (status === 404) {
    return NextResponse.json({ error: "That company wasn't found. Refresh the list.", code: "not_found" }, { status: 404 });
  }
  if (error instanceof BackendError && error.publicMessage) {
    return NextResponse.json({ error: error.publicMessage, code: "failed" }, { status });
  }
  console.error("[admin]", error instanceof Error ? error.message : error);
  return NextResponse.json(
    { error: "The WarAunty API couldn't do that right now. Try again in a moment.", code: "failed" },
    { status: status >= 400 && status < 600 ? status : 500 },
  );
}
