import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-12-16");
  return [
    {
      url: "https://clause-guard-rho.vercel.app/",
      lastModified,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: "https://clause-guard-rho.vercel.app/trust",
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: "https://clause-guard-rho.vercel.app/privacy",
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: "https://clause-guard-rho.vercel.app/terms",
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
