import { config } from "@workspace/i18n";

import { appConfig } from "~/config/app";
import { disallowedPaths } from "~/lib/seo/crawl";

import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // App-only routes and the starter's demo pages, in every locale.
      disallow: disallowedPaths(config.locales),
    },
    sitemap: `${appConfig.url}/sitemap.xml`,
  };
}
