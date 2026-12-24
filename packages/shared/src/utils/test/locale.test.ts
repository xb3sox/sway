import { describe, expect, it } from "vitest";

import { intlLocale, relativeTime } from "../locale";

describe("intlLocale", () => {
  it.each(["ar", "ar-EG", "ar-SA"])("prints 0-9 for %s", (locale) => {
    const tag = intlLocale(locale);

    expect(new Intl.NumberFormat(tag).resolvedOptions().numberingSystem).toBe(
      "latn",
    );
    expect(tag).toContain("-u-nu-latn");
    expect(
      new Date(2026, 6, 26).toLocaleDateString(tag, {
        day: "numeric",
        month: "long",
      }),
    ).toBe("26 يوليو");
  });

  it.each(["en", "es"])("leaves %s alone", (locale) =>
    expect(intlLocale(locale)).toBe(locale),
  );
});

describe("relativeTime", () => {
  const now = new Date("2026-07-01T12:00:00Z");
  const after = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

  it.each([
    ["en", 72, "in 3 days"],
    ["es", 72, "dentro de 3 días"],
    ["ar", 72, "خلال 3 أيام"],
    ["ar", 11 * 24, "خلال 11 يومًا"],
    ["ar", 5, "خلال 5 ساعات"],
    ["ar", -72, "قبل 3 أيام"],
    ["en", 0.5, "in 30 minutes"],
    ["en", 24 * 60, "in 2 months"],
  ])("in %s, %s hours away: %s", (locale, hours, text) => {
    expect(relativeTime(after(hours), locale, now)).toBe(text);
  });
});
