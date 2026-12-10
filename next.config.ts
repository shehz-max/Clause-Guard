import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Exclude scripts folder from TypeScript checking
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
};

export default nextConfig;
