import { NextResponse } from "next/server";

/**
 * Request-boundary controls for the seller portal (see CLAUDE.md, "Security").
 * Free of Node-only APIs so middleware (edge runtime) can import it too.
 *
 * Unlike apps/admin, this site is meant to be hosted, so the host list comes
 * from the environment. Fail closed: in production with ALLOWED_HOSTS unset,
 * every request is refused with a message saying so.
 */

const DEV_HOSTS = ["localhost:3000", "127.0.0.1:3000"];

export function allowedHosts(): Set<string> {
  const configured = (process.env.ALLOWED_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  if (configured.length) return new Set(configured);
  return new Set(process.env.NODE_ENV === "production" ? [] : DEV_HOSTS);
}

/** An Origin header is ours when its host is one we serve. */
export function isOwnOrigin(origin: string, hosts: Set<string>): boolean {
  try {
    const url = new URL(origin);
    const secure = url.protocol === "https:" || (url.protocol === "http:" && process.env.NODE_ENV !== "production");
    return secure && hosts.has(url.host.toLowerCase());
  } catch {
    return false;
  }
}

/** The API's origin, for the CSP's connect-src. Empty if unset or not https. */
export function apiOrigin(): string {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_API_BASE_URL ?? "");
    return url.protocol === "https:" ? url.origin : "";
  } catch {
    return "";
  }
}

export function jsonError(status: number, code: string, error: string): NextResponse {
  return NextResponse.json({ error, code }, { status });
}

const MAX_BODY_BYTES = 8 * 1024;

/** Reads a small JSON object body; anything else becomes a 413 / 422 response. */
export async function readJsonObject(
  request: Request,
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) {
    return { ok: false, response: jsonError(413, "too_large", "That request is too large.") };
  }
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
