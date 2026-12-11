import { describe, expect, it } from "vitest";

import { LISTING, localeMessages } from "./listing";

describe("store listing locales", () => {
  it("covers the panel's languages", () => {
    expect(Object.keys(LISTING).sort()).toEqual(["ar", "en", "es"]);
  });

  it.each(Object.entries(LISTING))(
    "%s fits the store limits",
    (_locale, { name, short }) => {
      // Manifest name ≤ 75 (room for a 20-char product name), summary ≤ 132.
      expect(`${"X".repeat(20)}: ${name}`.length).toBeLessThanOrEqual(75);
      expect(short.length).toBeLessThanOrEqual(132);
      expect(short.trim()).toBe(short);
    },
  );

  it("writes one messages.json per locale, named after the product", () => {
    const files = localeMessages("YOVLO");
    expect(files.map((f) => f.relativeDest).sort()).toEqual([
      "_locales/ar/messages.json",
      "_locales/en/messages.json",
      "_locales/es/messages.json",
    ]);
    const en = JSON.parse(
      files.find((f) => f.relativeDest.includes("/en/"))?.contents ?? "{}",
    );
    expect(en).toEqual({
      extName: { message: `YOVLO: ${LISTING.en.name}` },
      extDescription: { message: LISTING.en.short },
    });
  });
});
