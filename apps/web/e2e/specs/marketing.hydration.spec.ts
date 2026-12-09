import { expect, test } from "@playwright/test";

/** Production builds must hydrate without React errors such as #418 (#160). */
const PAGES = [
  { locale: "en", path: "/" },
  { locale: "ar", path: "/" },
  { locale: "en", path: "/waitlist" },
] as const;

test.describe("marketing hydration", () => {
  for (const { locale, path } of PAGES) {
    test(`${locale} ${path} has no page errors`, async ({ page, baseURL }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.context().addCookies([
        {
          name: "locale",
          value: locale,
          url: baseURL ?? "http://localhost:3000",
        },
      ]);
      await page.goto(path, { waitUntil: "networkidle" });

      expect(errors).toEqual([]);
    });
  }
});
