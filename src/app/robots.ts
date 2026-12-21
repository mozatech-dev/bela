import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/landing/content";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        // Landing publik di root boleh diindeks; ruang insiden dan API tidak.
        disallow: ["/ruang-insiden", "/api/", "/*?id="],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
