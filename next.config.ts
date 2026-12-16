import type { NextConfig } from "next";

const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }];
const security = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
];

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion", "date-fns"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Don't include scripts in the app build
  serverExternalPackages: [],
  async headers() {
    return [
      { source: "/:path*", headers: security },
      { source: "/dashboard/:path*", headers: noindex },
      { source: "/dashboard", headers: noindex },
      { source: "/upload/:path*", headers: noindex },
      { source: "/upload", headers: noindex },
      { source: "/templates/:path*", headers: noindex },
      { source: "/templates", headers: noindex },
      { source: "/settings/:path*", headers: noindex },
      { source: "/settings", headers: noindex },
      { source: "/contract/:path*", headers: noindex },
      { source: "/auth/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
      { source: "/historical/:path*", headers: noindex },
      { source: "/historical", headers: noindex },
      { source: "/team/:path*", headers: noindex },
      { source: "/team", headers: noindex },
      { source: "/workflows/:path*", headers: noindex },
      { source: "/workflows", headers: noindex },
      { source: "/custom-kb/:path*", headers: noindex },
      { source: "/custom-kb", headers: noindex },
    ];
  },
};

export default nextConfig;
