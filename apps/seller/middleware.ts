import { NextResponse, type NextRequest } from "next/server";
import { REFRESH_TOKEN_COOKIE } from "@/lib/auth/cookies";
import { allowedHosts, apiOrigin, isOwnOrigin, jsonError } from "@/lib/security";

const DEV = process.env.NODE_ENV !== "production";

// Portal routes need a session cookie. Add new top-level protected routes here,
// under app/(portal)/, and in lib/nav.ts if they belong in the sidebar.
const PROTECTED = [
  "/dashboard",
  "/assets",
  "/import",
  "/claims",
  "/customers",
  "/renewals",
  "/analytics",
  "/audit-log",
  "/team",
  "/settings",
  "/enterprise/status",
];

function isProtected(pathname: string): boolean {
  return pathname === "/" || PROTECTED.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * Per-request CSP. Next adds the nonce to its own scripts when it finds it in
 * the request's CSP header; the layout adds it to the inline theme script.
 * connect-src allows the WarAunty API, which the browser calls directly with
 * the in-memory access token. Dev also needs 'unsafe-eval' and the HMR socket.
 */
function contentSecurityPolicy(nonce: string): string {
  const api = apiOrigin();
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${DEV ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${api ? ` ${api}` : ""}${DEV ? " ws://localhost:3000 ws://127.0.0.1:3000" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(DEV ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function middleware(request: NextRequest) {
  // 1. Host allowlist (ALLOWED_HOSTS; localhost:3000 in dev). Stops DNS
  //    rebinding locally and Host-header tricks when hosted. Fails closed.
  const hosts = allowedHosts();
  const host = (request.headers.get("host") ?? "").toLowerCase();
  if (!hosts.has(host)) {
    // Logged (to CloudWatch when hosted) so a wrong ALLOWED_HOSTS is quick to fix.
    // Only the host names are logged, never cookies or other headers.
    console.warn("[seller] refused host", JSON.stringify({ host, forwardedHost: request.headers.get("x-forwarded-host") }));
    return new NextResponse(
      hosts.size ? "Unknown host" : "ALLOWED_HOSTS isn't set for this deployment, so every request is refused.",
      { status: 421 },
    );
  }

  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (request.method !== "GET") {
      // 2. CSRF: refuse foreign origins (the cookie is SameSite=Lax, but every
      //    localhost port counts as the same site), and anything that isn't
      //    JSON, which a cross-site <form> can't send.
      const origin = request.headers.get("origin");
      if (origin !== null && !isOwnOrigin(origin, hosts)) {
        return jsonError(403, "forbidden", "Requests must come from this site.");
      }
      if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
        return jsonError(415, "unsupported", "Requests must be JSON.");
      }
    }
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "no-store"); // tokens and profile data are never cached
    return response;
  }

  // 3. Portal pages without a session cookie → sign in. Whether the session is
  //    still valid is checked by AuthProvider's refresh on load (PortalGate).
  const protectedPage = isProtected(pathname);
  if (protectedPage && !request.cookies.has(REFRESH_TOKEN_COOKIE)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 4. Every page: CSP with a fresh nonce.
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  if (protectedPage) response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  // Everything except Next's static files and the dev hot-reload socket.
  matcher: ["/((?!_next/static|_next/image|_next/webpack-hmr|favicon.ico).*)"],
};
