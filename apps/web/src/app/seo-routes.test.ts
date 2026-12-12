import { describe, expect, it, vi } from "vitest";

import robots from "./robots";
import sitemap from "./sitemap";

vi.mock("~/config/app", () => ({
  appConfig: { url: "https://yovlo.test", locale: "en" },
}));

vi.mock("@workspace/cms", () => ({
  CollectionType: { LEGAL: "legal", BLOG: "blog" },
  ContentStatus: { PUBLISHED: "published" },
  getContentItems: ({ collection }: { collection: string }) => ({
    items:
      collection === "blog"
        ? [{ slug: "first-post", lastModifiedAt: "2026-02-01" }]
        : [{ slug: "privacy-policy", lastModifiedAt: "2026-01-01" }],
  }),
}));

describe("robots.txt", () => {
  it("blocks the starter's demo routes in every locale", () => {
    const { rules } = robots();
    const disallow = Array.isArray(rules) ? [] : rules.disallow;
    for (const path of ["/waitlist", "/ar/waitlist"])
      expect(disallow).toContain(path);
    for (const path of ["/pricing", "/blog", "/es/blog"])
      expect(disallow).not.toContain(path);
  });
});

describe("sitemap.xml", () => {
  it("lists YOVLO pages, the blog and its posts", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual([
      "https://yovlo.test/",
      "https://yovlo.test/pricing",
      "https://yovlo.test/contact",
      "https://yovlo.test/safety",
      "https://yovlo.test/blog",
      "https://yovlo.test/blog/first-post",
      "https://yovlo.test/legal/privacy-policy",
    ]);
  });
});
