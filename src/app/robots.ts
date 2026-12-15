import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard",
          "/upload",
          "/templates",
          "/settings",
          "/contract/",
          "/auth/",
          "/api/",
          "/historical",
          "/team",
          "/workflows",
          "/custom-kb",
        ],
      },
    ],
    sitemap: "https://clause-guard-rho.vercel.app/sitemap.xml",
  };
}
