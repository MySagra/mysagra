import type { NextConfig } from "next";

// frame-ancestors / X-Frame-Options stop the panel being framed (clickjacking); the rest are
// cheap hardening headers. No script-src policy here so Next's hydration is left untouched.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  // Dev only: lets a phone on the local network load the dev server (HMR and dev assets)
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
