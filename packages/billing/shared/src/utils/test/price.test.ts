import { describe, expect, it } from "vitest";

import { formatPrice } from "../price";

/** Direction marks and no-break spaces are invisible: compare what is read. */
const visible = (text: string) =>
  text.replace(/[\u200e\u200f\u061c\u2066-\u2069]/g, "").replace(/\s/g, " ");

const dollars = (amount: number, lang?: string) =>
  formatPrice({ amount, currency: "USD" }, lang);

describe("formatPrice", () => {
  it.each([
    ["en", "$9.99"],
    ["es", "9,99 US$"],
    ["ar", "9.99 US$"],
  ])("writes 9.99 dollars in %s", (lang, text) => {
    expect(visible(dollars(999, lang))).toBe(text);
  });

  it("keeps the Arabic currency in one piece, so it is not drawn as $US", () => {
    expect(dollars(999, "ar")).toContain("\u2068US$\u2069");
    expect(visible(dollars(0, "ar"))).toBe("0 US$");
  });

  it("adds no hidden marks in left-to-right languages", () => {
    expect(dollars(999, "en")).toBe("$9.99");
  });
});
