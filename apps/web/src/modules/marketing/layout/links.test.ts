import { describe, expect, it } from "vitest";

import { marketingLinks } from "./links";

describe("marketingLinks", () => {
  it("lists Pricing and Contact only", () => {
    expect(marketingLinks.map((link) => link.href)).toEqual([
      "/pricing",
      "/contact",
    ]);
  });

  it("never links the starter's demo pages", () => {
    for (const { href } of marketingLinks)
      expect(href).not.toMatch(/^\/(blog|waitlist)/);
  });
});
