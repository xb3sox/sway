import { describe, expect, it } from "vitest";

import { disallowedPaths } from "./crawl";

describe("disallowedPaths", () => {
  it("blocks the demo routes bare and under every locale", () => {
    const paths = disallowedPaths(["en", "ar", "es"]);
    for (const path of ["/waitlist", "/dashboard"]) {
      expect(paths).toContain(path);
      expect(paths).toContain(`/en${path}`);
      expect(paths).toContain(`/ar${path}`);
      expect(paths).toContain(`/es${path}`);
    }
  });

  it("keeps public YOVLO pages crawlable", () => {
    const paths = disallowedPaths(["en", "es"]);
    for (const path of [
      "/",
      "/pricing",
      "/contact",
      "/es/pricing",
      "/blog",
      "/es/blog",
    ])
      expect(paths).not.toContain(path);
  });
});
