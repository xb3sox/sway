import { describe, expect, it } from "vitest";

import { intlLocale } from "../locale";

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
