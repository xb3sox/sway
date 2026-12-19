import { describe, expect, it } from "vitest";

import { localeFromPathname, resolveLocale } from "./resolve-locale";

describe("resolveLocale", () => {
  it("keeps supported locales", () => {
    expect(resolveLocale("ar", "en")).toBe("ar");
    expect(resolveLocale("es", "en")).toBe("es");
  });
  it("falls back to the default", () => {
    expect(resolveLocale("xx", "en")).toBe("en");
    expect(resolveLocale(undefined, "en")).toBe("en");
  });
});

describe("localeFromPathname", () => {
  it("reads the first segment", () => {
    expect(localeFromPathname("/ar/xyz", "en")).toBe("ar");
    expect(localeFromPathname("/es", "en")).toBe("es");
  });
  it("falls back for unknown or missing paths", () => {
    expect(localeFromPathname("/xyz/abc", "en")).toBe("en");
    expect(localeFromPathname(null, "en")).toBe("en");
  });
});
