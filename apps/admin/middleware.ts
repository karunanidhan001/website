import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE } from "@/lib/cookie";
import { ALLOWED_HOSTS, OWN_ORIGINS, jsonError } from "@/lib/security";

const DEV = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy, with a fresh nonce per request. Next adds the nonce
 * to its own scripts when it finds it in the request's CSP header; the layout
 * adds it to the inline theme script. Dev needs 'unsafe-eval' (React's dev
 * build) and the hot-reload websocket.
 */
function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${DEV ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${DEV ? " ws://localhost:3002 ws://127.0.0.1:3002" : ""}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function middleware(request: NextRequest) {
  // 1. Host allowlist: a page on another domain that re-points its DNS at
  //    127.0.0.1 (DNS rebinding) arrives with its own Host header and stops here.
  if (!ALLOWED_HOSTS.has(request.headers.get("host") ?? "")) {
    return new NextResponse("Unknown host", { status: 421 });
  }

  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (request.method !== "GET") {
      // 2. Every localhost port is one "site" to a browser, so SameSite alone
      //    would let a page on :3000 or :3001 post here. Refuse foreign origins…
      const origin = request.headers.get("origin");
      if (origin !== null && !OWN_ORIGINS.has(origin)) {
        return jsonError(403, "forbidden", "Requests must come from this site.");
      }
      // …and anything that isn't JSON: a cross-site <form> can't send JSON, and
      //    a cross-site fetch() with JSON needs a CORS preflight, which fails here.
      if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
        return jsonError(415, "unsupported", "Requests must be JSON.");
      }
    }
    const response = NextResponse.next();
    // 3. Company details and session state are never cached.
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  // 4. Pages: no session cookie → sign-in page. Whether the session still works
  //    is checked by the page's first API call, which signs the admin out if not.
  if (pathname === "/" && !request.cookies.has(ADMIN_COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  // Everything except Next's static files and the dev hot-reload socket.
  matcher: ["/((?!_next/static|_next/image|_next/webpack-hmr|favicon.ico).*)"],
};
