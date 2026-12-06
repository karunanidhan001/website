import type { NextConfig } from "next";

/**
 * Headers on every response, static files included. The CSP is set per request
 * in middleware.ts (it carries a nonce). No HSTS: this site is plain
 * http://localhost and never served over HTTPS, so HSTS would do nothing here.
 */
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" }, // with CSP frame-ancestors 'none': no clickjacking
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" }, // company website links don't learn this URL
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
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
