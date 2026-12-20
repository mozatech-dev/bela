import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/landing/content";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/landing`,
      lastModified: new Date("2026-12-20T00:00:00.000Z"),
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
