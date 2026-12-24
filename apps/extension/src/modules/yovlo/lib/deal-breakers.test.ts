import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { dealBreakerLabel, swipeActionLabel } from "./deal-breakers";
import { decideSwipe } from "./engine";

import type { TranslationKey } from "./i18n";

const translate = (locale: string) => {
  const strings: unknown = JSON.parse(
    readFileSync(
      resolve(
        import.meta.dirname,
        `../../../../../../packages/i18n/src/translations/${locale}/extension.json`,
      ),
      "utf8",
    ),
  );
  return (key: TranslationKey) =>
    String(
      key
        .split(".")
        .reduce<unknown>(
          (node, part) => (node as Record<string, unknown>)[part],
          strings,
        ),
    );
};

/** What Today's status line shows after auto-swipe skips this profile. */
const skipped = (locale: string, profile: string, boundary: string) =>
  swipeActionLabel(
    decideSwipe(profile, [boundary], null).label,
    translate(locale),
  );

describe("the status line after a skip", () => {
  it.each([
    ["en", "✗ smoker"],
    ["es", "✗ fuma"],
    ["ar", "✗ مدخّن/ة"],
  ])("names a suggested deal-breaker in %s", (locale, text) => {
    expect(skipped(locale, "Social smoker", "smoker")).toBe(text);
  });

  it("covers a deal-breaker of two words", () => {
    expect(skipped("ar", "Long distance is fine", "long distance")).toBe(
      "✗ علاقة عن بُعد",
    );
  });

  it("keeps the user's own words as typed", () => {
    expect(skipped("ar", "I love Techno", "techno")).toBe("✗ techno");
    expect(dealBreakerLabel("toString", translate("ar"))).toBe("toString");
  });

  it("leaves the other actions alone", () => {
    for (const action of ["→ Coffee date", "♥ coffee", "☕"])
      expect(swipeActionLabel(action, translate("ar"))).toBe(action);
  });
});
