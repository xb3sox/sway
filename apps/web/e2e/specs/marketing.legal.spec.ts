import { expect, test } from "@playwright/test";

const PATHS = [
  "/legal/privacy-policy",
  "/es/legal/privacy-policy",
  "/ar/legal/privacy-policy",
  "/legal/cookie-policy",
];

/** Who receives which data must not hide behind a sideways scroll. */
for (const path of PATHS)
  test(`the tables on ${path} fit a computer screen`, async ({
    page,
    baseURL,
  }) => {
    const value = /^\/(es|ar)\//.exec(path)?.[1] ?? "en";
    await page
      .context()
      .addCookies([
        { name: "locale", value, url: baseURL ?? "http://localhost:3000" },
      ]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);

    const hidden = await page
      .locator("main table")
      .evaluateAll((tables) =>
        tables.map(
          ({ parentElement: box }) =>
            (box?.scrollWidth ?? 0) - (box?.clientWidth ?? 0),
        ),
      );
    expect(hidden.length).toBeGreaterThan(0);
    for (const width of hidden) expect(width).toBeLessThanOrEqual(1);
  });
