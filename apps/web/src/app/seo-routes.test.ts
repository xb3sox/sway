import { describe, expect, it, vi } from "vitest";

import robots from "./robots";
import sitemap from "./sitemap";

vi.mock("~/config/app", () => ({
  appConfig: { url: "https://yovlo.test", locale: "en" },
}));

vi.mock("@workspace/cms", () => ({
  CollectionType: { LEGAL: "legal", BLOG: "blog" },
  getContentItems: () => ({
    items: [{ slug: "privacy-policy", lastModifiedAt: "2026-01-01" }],
  }),
}));

describe("robots.txt", () => {
  it("blocks the starter's demo routes in every locale", () => {
    const { rules } = robots();
    const disallow = Array.isArray(rules) ? [] : rules.disallow;
    for (const path of ["/blog", "/waitlist", "/es/blog", "/ar/waitlist"])
      expect(disallow).toContain(path);
    expect(disallow).not.toContain("/pricing");
  });
});

describe("sitemap.xml", () => {
  it("lists only YOVLO pages", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual([
      "https://yovlo.test/",
      "https://yovlo.test/pricing",
      "https://yovlo.test/contact",
      "https://yovlo.test/safety",
      "https://yovlo.test/legal/privacy-policy",
    ]);
    expect(urls.some((url) => url.includes("/blog"))).toBe(false);
  });
});
