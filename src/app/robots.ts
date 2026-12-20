import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/landing/content";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/landing", "/landing/"],
        // Jangan indeks ruang insiden (root) maupun endpoint API; landing publik boleh.
        disallow: ["/", "/api/", "/*?id="],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
