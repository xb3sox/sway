import { expect, test } from "@playwright/test";

import { storeUrl } from "../launch";

import type { Page } from "@playwright/test";

const PHONE = { width: 390, height: 844 };
/** What is left of a phone screen once the on-screen keyboard is up. */
const WITH_KEYBOARD = { width: 390, height: 508 };
const SIZES = [
  PHONE,
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

const PAGES = {
  home: "/",
  "sign-in": "/auth/login",
  "sign-up": "/auth/register",
} as const;

const openFirstVisit = async (page: Page, path: string, size = PHONE) => {
  await page.setViewportSize(size);
  await page.goto(path);
  const banner = page.getByTestId("consent-banner-card");
  await expect(banner).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("html")).toHaveAttribute("data-consent-banner");
  return banner;
};

/** Page controls (not the banner's own) whose visible part it sits on. */
const coveredControls = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-testid="consent-banner-root"]');
    const card = document.querySelector('[data-testid="consent-banner-card"]');
    if (!root || !card) return ["no banner"];
    const banner = card.getBoundingClientRect();
    // The body cuts off what it scrolls; without that the window does.
    const isScroller = getComputedStyle(
      document.documentElement,
    ).overflowY.includes("hidden");
    const pageEnd = isScroller
      ? document.body.getBoundingClientRect().bottom
      : innerHeight;
    return [...document.querySelectorAll("a, button, input, select, textarea")]
      .filter((control) => !root.contains(control))
      .filter((control) => {
        const box = control.getBoundingClientRect();
        if (!box.width || !box.height) return false;
        let parent = control.parentElement;
        while (parent && getComputedStyle(parent).position !== "fixed")
          parent = parent.parentElement;
        const end = Math.min(box.bottom, parent ? innerHeight : pageEnd);
        return (
          box.top < end &&
          end > banner.top + 1 &&
          box.top < banner.bottom &&
          box.right > banner.left &&
          box.left < banner.right
        );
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
    for (const size of SIZES) {
      test(`cookie banner covers nothing on ${name} in ${locale} at ${size.width}x${size.height}`, async ({
        page,
        browserName,
      }) => {
        test.slow(); // walks every control with the keyboard
        const prefix = locale === "en" ? "" : `/${locale}`;
        const banner = await openFirstVisit(page, `${prefix}${path}`, size);

        expect(await coveredControls(page)).toEqual([]);
        const bar = await banner.boundingBox();
        expect(bar?.width).toBe(size.width);
        expect(bar?.height).toBeLessThan(size.height / 4);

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
        // Safari leaves the plain links of the short sign-up page out.
        expect(seen).toBeGreaterThan(name === "sign-up" ? 4 : 5);
        expect(covered).toEqual([]);
        await expect(banner).toBeInViewport({ ratio: 1 });
        if (size !== PHONE) return;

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
}

test("the page scrolls and changes as usual behind the banner", async ({
  page,
}) => {
  await openFirstVisit(page, "/", { width: 1440, height: 900 });
  const offset = () =>
    page.evaluate(() => Math.max(scrollY, document.body.scrollTop));
  // With nothing focused, as after opening a page.
  await page.keyboard.press("PageDown");
  await expect.poll(offset).toBeGreaterThan(200);
  await page.keyboard.press("End");
  await expect.poll(offset).toBeGreaterThan(2000);

  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Contact", exact: true })
    .click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect.poll(offset).toBeLessThan(100);
});

for (const locale of ["en", "ar"]) {
  test(`the banner does not move the page sideways in ${locale}`, async ({
    page,
  }) => {
    await openFirstVisit(page, `/${locale}/auth/login`);
    const sides = () =>
      page.locator("main").evaluate((main) => {
        const { left, right } = main.getBoundingClientRect();
        return [left, right];
      });
    const open = await sides();
    await page.getByTestId("consent-banner-reject-button").click();
    await expect(page.locator("html")).not.toHaveAttribute(
      "data-consent-banner",
    );
    expect(await sides()).toEqual(open);
  });
}

const offsetOf = (page: Page) =>
  page.evaluate(() => Math.max(scrollY, document.body.scrollTop));

/** Scrolls down the home page and follows a link, the banner still open. */
const leaveHomeAt = async (page: Page, top: number) => {
  await openFirstVisit(page, "/", { width: 1440, height: 900 });
  await page.evaluate((y) => {
    document.body.scrollTo({ top: y, behavior: "instant" });
    window.scrollTo({ top: y, behavior: "instant" });
  }, top);
  await expect.poll(() => offsetOf(page)).toBe(top);
  // The mouse itself: `click()` first scrolls the page to the sticky header.
  const link = await page
    .getByRole("banner")
    .getByRole("link", { name: "Contact", exact: true })
    .boundingBox();
  if (!link) throw new Error("The header has no Contact link.");
  await page.mouse.click(link.x + link.width / 2, link.y + link.height / 2);
  await expect(page).toHaveURL(/\/contact$/);
  // The address changes before the page does.
  await expect(page.locator("#hero")).not.toBeAttached();
  await expect.poll(() => offsetOf(page)).toBeLessThan(100);
};

test("Back and Forward keep the reader's place while the banner is open", async ({
  page,
}) => {
  await leaveHomeAt(page, 2500);
  await page.goBack();
  await expect(page.locator("#hero")).toBeAttached();
  await expect.poll(() => offsetOf(page)).toBe(2500);
  await page.goForward();
  await expect(page).toHaveURL(/\/contact$/);
  await expect.poll(() => offsetOf(page)).toBeLessThan(100);
  await page.goBack();
  await expect.poll(() => offsetOf(page)).toBe(2500);
});

test("Back to a page that was never scrolled opens it at the top", async ({
  page,
}) => {
  await leaveHomeAt(page, 0);
  await page.evaluate(() =>
    document.body.scrollTo({ top: 400, behavior: "instant" }),
  );
  await expect.poll(() => offsetOf(page)).toBe(400);
  await page.goBack();
  await expect(page.locator("#hero")).toBeAttached();
  await expect.poll(() => offsetOf(page)).toBe(0);
});

test("Back keeps the reader's place when the banner was closed meanwhile", async ({
  page,
}) => {
  await leaveHomeAt(page, 2500);
  await page.getByRole("button", { name: "Reject all" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-consent-banner");
  await page.goBack();
  await expect(page.locator("#hero")).toBeAttached();
  await expect.poll(() => offsetOf(page)).toBe(2500);
});

test("a reload keeps the reader's place while the banner is open", async ({
  page,
}) => {
  await openFirstVisit(page, "/", { width: 1440, height: 900 });
  await page.evaluate(() => {
    document.body.scrollTo({ top: 2500, behavior: "instant" });
    window.scrollTo({ top: 2500, behavior: "instant" });
  });
  await expect.poll(() => offsetOf(page)).toBe(2500);
  // The page's own reload: in Firefox `page.reload()` is a new visit instead.
  await Promise.all([
    page.waitForEvent("load"),
    page.evaluate(() => {
      setTimeout(() => window.location.reload());
    }),
  ]);
  await expect(page.locator("html")).toHaveAttribute("data-consent-banner");
  await expect.poll(() => offsetOf(page)).toBe(2500);
});

// 200% zoom: a 390x844 phone, and a 640x512 window.
for (const size of [
  { width: 195, height: 422 },
  { width: 320, height: 256 },
]) {
  for (const locale of ["en", "es", "ar"]) {
    test(`the banner leaves half of a ${size.width}x${size.height} screen in ${locale}`, async ({
      page,
    }) => {
      const banner = await openFirstVisit(page, `/${locale}/auth/login`, size);
      const bar = await banner.boundingBox();
      expect(bar?.width).toBe(size.width);
      expect(bar?.height).toBeLessThanOrEqual(size.height / 2);

      const buttons = await banner.locator("button").evaluateAll((all) =>
        all.map((button) => {
          const words = document.createRange();
          words.selectNodeContents(button);
          const [box, text] = [button, words].map((it) =>
            it.getBoundingClientRect(),
          );
          return {
            left: box!.left,
            right: box!.right,
            top: box!.top,
            bottom: box!.bottom,
            width: Math.round(box!.width),
            height: Math.round(box!.height),
            isTextInside:
              text!.left >= box!.left &&
              text!.right <= box!.right &&
              text!.top >= box!.top &&
              text!.bottom <= box!.bottom,
          };
        }),
      );
      expect(buttons).toHaveLength(3);
      for (const [index, one] of buttons.entries()) {
        expect(one.isTextInside).toBe(true);
        expect(one.left).toBeGreaterThanOrEqual(0);
        expect(one.right).toBeLessThanOrEqual(size.width);
        for (const other of buttons.slice(index + 1))
          expect(
            one.right <= other.left ||
              other.right <= one.left ||
              one.bottom <= other.top ||
              other.bottom <= one.top,
          ).toBe(true);
      }
      const [, reject, accept] = buttons;
      expect([reject?.width, reject?.height]).toEqual([
        accept?.width,
        accept?.height,
      ]);

      // Both can be brought into view together.
      const accepted = page.getByTestId("consent-banner-accept-button");
      await accepted.focus();
      await accepted.scrollIntoViewIfNeeded();
      await expect(accepted).toBeInViewport({ ratio: 0.99 });
      await expect(
        page.getByTestId("consent-banner-reject-button"),
      ).toBeInViewport({ ratio: 0.99 });
    });
  }
}

test("home shows its main button on a first visit", async ({ page }) => {
  const banner = await openFirstVisit(page, "/");
  const action = page.locator("#hero").getByRole("link", {
    name: storeUrl ? "Add to Chrome" : "Join the waitlist",
  });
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
