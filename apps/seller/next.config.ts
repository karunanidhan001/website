import type { NextConfig } from "next";

/**
 * Headers on every response, static files included. The CSP is set per request
 * in middleware.ts (it carries a nonce). HSTS only in production: it tells
 * browsers to use HTTPS for this host from then on, which must never be sent
 * for http://localhost.
 */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" }, // with CSP frame-ancestors 'none': no clickjacking
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  // The shared package ships TypeScript source, not built JS.
  transpilePackages: ["@warraunty/core"],
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
