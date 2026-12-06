import { NextResponse } from "next/server";

/**
 * Request-boundary controls for the admin site (see CLAUDE.md, "Security").
 * Kept free of Node-only APIs so middleware (edge runtime) can import it too.
 */

/** The only hosts this site answers to. Anything else is a DNS-rebinding attempt or a mistake. */
export const ALLOWED_HOSTS = new Set(["localhost:3002", "127.0.0.1:3002"]);

/** Pages this site's own forms are served from. */
export const OWN_ORIGINS = new Set(["http://localhost:3002", "http://127.0.0.1:3002"]);

/** Request bodies here are a few hundred bytes; anything bigger is refused unread. */
const MAX_BODY_BYTES = 8 * 1024;

export function jsonError(status: number, code: string, error: string, headers?: HeadersInit): NextResponse {
  return NextResponse.json({ error, code }, { status, headers });
}

/* ------------------------------------------------------------- rate limits */

/**
 * Fixed-window counters in this process's memory. Correct here because the
 * site is one local process (`next dev` on 127.0.0.1); if it ever ran as more
 * than one instance, these would need a shared store.
 */
const windows = new Map<string, { count: number; resetAt: number }>();

export const LIMITS = {
  // Sign-in attempts, counted across every email: there is only one admin.
  login: { max: 10, windowMs: 15 * 60 * 1000 },
  // Approve / reject / revoke. A person deciding by hand never gets near this.
  decide: { max: 30, windowMs: 60 * 1000 },
  // List reads (each one also refreshes the session against the backend).
  read: { max: 120, windowMs: 60 * 1000 },
} as const;

/** Returns a 429 response when `key` is over its limit, otherwise null and counts the hit. */
export function rateLimit(kind: keyof typeof LIMITS, key = kind): NextResponse | null {
  const { max, windowMs } = LIMITS[kind];
  const now = Date.now();
  const entry = windows.get(key);
  if (!entry || entry.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  entry.count += 1;
  if (entry.count <= max) return null;
  const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
  const minutes = Math.max(1, Math.ceil(retryAfter / 60));
  return jsonError(
    429,
    "too_many",
    `Too many attempts. Wait ${minutes} minute${minutes === 1 ? "" : "s"}, then try again.`,
    { "Retry-After": String(retryAfter) },
  );
}

/** Clears a counter, e.g. the sign-in limit after a successful sign-in. */
export function resetRateLimit(key: string): void {
  windows.delete(key);
}

/* ------------------------------------------------------------- input */

/**
 * Reads a small JSON object body. Refuses anything that isn't JSON, is over
 * MAX_BODY_BYTES or isn't an object, so handlers only ever see a plain object.
 */
export async function readJsonObject(
  request: Request,
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return { ok: false, response: jsonError(413, "too_large", "That request is too large.") };
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return { ok: false, response: jsonError(413, "too_large", "That request is too large.") };
  if (!text) return { ok: true, body: {} };
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return { ok: true, body: parsed as Record<string, unknown> };
    }
  } catch {
    // fall through
  }
  return { ok: false, response: jsonError(422, "invalid", "The request wasn't understood.") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Company ids are `crypto.randomUUID()` values (backend `enterpriseSignup`). */
export function isCompanyId(value: string): boolean {
  return UUID.test(value);
}

export const REASON_MAX = 500;

/** A rejection / revocation reason: required, trimmed, at most REASON_MAX characters. */
export function parseReason(value: unknown): { ok: true; reason: string } | { ok: false; response: NextResponse } {
  const reason = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!reason) return { ok: false, response: jsonError(422, "invalid", "Write the reason the company will see.") };
  if (reason.length > REASON_MAX) {
    return { ok: false, response: jsonError(422, "invalid", `Keep the reason under ${REASON_MAX} characters.`) };
  }
  return { ok: true, reason };
}

/** Email + password for sign-in, with Cognito's own length limits. */
export function parseCredentials(
  body: Record<string, unknown>,
): { ok: true; email: string; password: string } | { ok: false; response: NextResponse } {
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 254 || !password || password.length > 256) {
    return { ok: false, response: jsonError(422, "invalid", "Enter your email and password.") };
  }
  return { ok: true, email, password };
}
