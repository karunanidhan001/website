import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The shared package ships TypeScript source, not built JS.
  transpilePackages: ["@warraunty/core"],
};

export default nextConfig;
