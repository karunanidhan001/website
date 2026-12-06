import { NextResponse, type NextRequest } from "next/server";
import { REFRESH_COOKIE } from "@/lib/auth/cookies";

// The access token is memory-only, so the refresh cookie is the one thing
// middleware can check. Its presence doesn't prove the session is alive —
// SessionProvider's refresh on load does, and signs the user out if not.
export function middleware(request: NextRequest) {
  if (request.cookies.has(REFRESH_COOKIE)) return NextResponse.next();
  const login = new URL("/login", request.url);
  if (request.nextUrl.pathname !== "/") login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = {
  // Every page except sign-in itself and the auth/API routes.
  matcher: ["/", "/renewals/:path*", "/analytics/:path*"],
};
