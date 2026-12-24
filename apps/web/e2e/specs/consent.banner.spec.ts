import { expect, test } from "@playwright/test";

import type { Page } from "@playwright/test";

const PHONE = { width: 390, height: 844 };
/** What is left of a phone screen once the on-screen keyboard is up. */
const WITH_KEYBOARD = { width: 390, height: 508 };

const PAGES = { home: "/", "sign-in": "/auth/login" } as const;

const openFirstVisit = async (page: Page, path: string) => {
  await page.setViewportSize(PHONE);
  await page.goto(path);
  const banner = page.getByTestId("consent-banner-card");
  await expect(banner).toBeVisible({ timeout: 30_000 });
  // The page makes room once the banner has a height.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          innerHeight -
          Math.round(document.body.getBoundingClientRect().height),
      ),
    )
    .toBeGreaterThan(50);
  return banner;
};

/** Page controls (not the banner's own) whose visible part it sits on. */
const coveredControls = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-testid="consent-banner-root"]');
    const card = document.querySelector('[data-testid="consent-banner-card"]');
    if (!root || !card) return ["no banner"];
    const top = card.getBoundingClientRect().top;
    // The page scrolls inside the body, which must end where the banner starts.
    const pageEnd = document.body.getBoundingClientRect().bottom;
    return [...document.querySelectorAll("a, button, input, select, textarea")]
      .filter((control) => !root.contains(control))
      .filter((control) => {
        const box = control.getBoundingClientRect();
        if (!box.width || !box.height || box.top >= innerHeight) return false;
        let parent = control.parentElement;
        while (parent && getComputedStyle(parent).position !== "fixed")
          parent = parent.parentElement;
        const end = parent ? box.bottom : Math.min(box.bottom, pageEnd);
        return box.top < pageEnd && end > top + 1;
      })
      .map((control) => control.outerHTML.slice(0, 120));
  });

const focusedIsClear = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-testid="consent-banner-root"]');
    const card = document.querySelector('[data-testid="consent-banner-card"]');
    const focused = document.activeElement;
    if (!focused || focused === document.body || root?.contains(focused))
      return null;
    const box = focused.getBoundingClientRect();
    const top = card?.getBoundingClientRect().top ?? 0;
    return {
      control: focused.outerHTML.slice(0, 120),
      isClear: box.bottom <= top && box.bottom > 0,
    };
  });

for (const locale of ["en", "es", "ar"] as const) {
  for (const [name, path] of Object.entries(PAGES)) {
    test(`cookie banner covers nothing on ${name} in ${locale}`, async ({
      page,
      browserName,
    }) => {
      test.slow(); // walks every control with the keyboard
      const prefix = locale === "en" ? "" : `/${locale}`;
      const banner = await openFirstVisit(page, `${prefix}${path}`);

      expect(await coveredControls(page)).toEqual([]);

      // Safari only tabs to links with Alt.
      const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
      const covered: string[] = [];
      let seen = 0;
      for (let step = 0; step < 120; step++) {
        await page.keyboard.press(tab);
        let focused = await focusedIsClear(page);
        // Safari scrolls to the focused control a moment later.
        for (let wait = 0; focused?.isClear === false && wait < 10; wait++) {
          await page.waitForTimeout(100);
          focused = await focusedIsClear(page);
        }
        if (!focused) {
          if (seen > 0) break; // past the page: the banner, or the end
          continue;
        }
        seen += 1;
        if (!focused.isClear) covered.push(focused.control);
      }
      expect(seen).toBeGreaterThan(5);
      expect(covered).toEqual([]);

      for (const field of await page.locator("main input:visible").all()) {
        // The keyboard opens after the field is focused, as on a phone.
        await page.setViewportSize(PHONE);
        await field.focus();
        await page.setViewportSize(WITH_KEYBOARD);
        await expect
          .poll(() => focusedIsClear(page))
          .toMatchObject({
            isClear: true,
          });
      }
      await page.setViewportSize(WITH_KEYBOARD);
      expect(await coveredControls(page)).toEqual([]);
      await expect(banner).toBeInViewport({ ratio: 1 });
    });
  }
}

test("home shows its main button on a first visit", async ({ page }) => {
  const banner = await openFirstVisit(page, "/");
  const action = page
    .locator("#hero")
    .getByRole("link", { name: "Join the waitlist" });
  const [button, card] = [
    await action.boundingBox(),
    await banner.boundingBox(),
  ];
  expect((button?.y ?? 0) + (button?.height ?? 0)).toBeLessThanOrEqual(
    card?.y ?? 0,
  );
});

test("declining cookies is as easy as accepting", async ({ page }) => {
  await openFirstVisit(page, "/auth/login");
  const reject = page.getByRole("button", { name: "Reject all" });
  const accept = page.getByRole("button", { name: "Accept all" });
  const look = (name: "Reject all" | "Accept all") =>
    page.getByRole("button", { name }).evaluate((button) => {
      const { width, height, y } = button.getBoundingClientRect();
      const { color, backgroundColor, boxShadow, fontWeight, fontSize } =
        getComputedStyle(button);
      return {
        size: [Math.round(width), Math.round(height), Math.round(y)],
        color,
        backgroundColor,
        boxShadow,
        fontWeight,
        fontSize,
      };
    });
  await expect(accept).toBeVisible();
  expect(await look("Reject all")).toEqual(await look("Accept all"));

  await reject.click();
  await expect(page.getByTestId("consent-banner-root")).toBeHidden();
  // The page takes its room back.
  await expect(page.locator("html")).not.toHaveAttribute("data-consent-banner");
});

test("closing the banner keeps the reader's place", async ({ page }) => {
  await openFirstVisit(page, "/");
  const heading = page.locator("#faq");
  await heading.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500); // smooth scrolling settles
  const before = (await heading.boundingBox())?.y ?? 0;
  await page.getByRole("button", { name: "Reject all" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-consent-banner");
  const after = (await heading.boundingBox())?.y ?? 0;
  expect(Math.abs(after - before)).toBeLessThanOrEqual(2);
});
