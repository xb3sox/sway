import { config } from "@workspace/i18n";

import { appConfig } from "~/config/app";

import type { MetadataRoute } from "next";

const BLOCKED = ["/api", "/dashboard", "/auth", "/blog", "/waitlist"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // The starter's blog samples and waitlist demo aren't YOVLO pages,
      // in any locale ("/es/blog", "/ar/waitlist").
      disallow: [
        ...BLOCKED,
        ...config.locales.flatMap((locale) =>
          BLOCKED.map((path) => `/${locale}${path}`),
        ),
      ],
    },
    sitemap: `${appConfig.url}/sitemap.xml`,
  };
}
