import { expect, test } from "@playwright/test";
import { createRequire } from "node:module";

import type { Locator, Page } from "@playwright/test";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const PHONE = { width: 390, height: 844 };

const TEXT = {
  en: { dir: "ltr", reject: "Reject all", accept: "Accept all" },
  es: { dir: "ltr", reject: "Rechazar todo", accept: "Aceptar todo" },
  ar: { dir: "rtl", reject: "رفض الكل", accept: "قبول الكل" },
} as const;
const SETTINGS =
  /^(Cookie preferences|Preferencias de cookies|تفضيلات ملفات تعريف الارتباط)$/;
const LOCALES = ["en", "es", "ar"] as const;

const bannerOf = (page: Page) => page.getByTestId("consent-banner-card");
const buttonOf = (page: Page, action: "accept" | "reject" | "customize") =>
  page.getByTestId(`consent-banner-${action}-button`);
/** The footer link: it only shows once the consent library runs. */
const settingsOf = (page: Page) =>
  page.getByRole("contentinfo").getByRole("button", { name: SETTINGS });

/** Holds back every script file, as on a slow phone, until `release()`. */
const holdScripts = async (page: Page) => {
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/**", async (route) => {
    if (route.request().resourceType() === "script") await gate;
    await route.continue();
  });
  return () => release?.();
};

/** Requests to analytics, or to any other computer. */
const watchTrackers = (page: Page) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!url.protocol.startsWith("http")) return;
    if (url.hostname !== "localhost" || url.pathname.includes("/_vercel/"))
      requests.push(request.url());
  });
  return requests;
};

/** The saved answer to analytics: "1", "0", or nothing. */
const savedChoice = async (page: Page) => {
  const cookies = await page.context().cookies();
  const value = cookies.find(({ name }) => name === "c15t")?.value ?? "";
  return /(?:^|&)me=([01])\./.exec(decodeURIComponent(value))?.[1];
};

/** Tells if any frame of the next page loads has shown the banner. */
const watchForFlash = async (page: Page) => {
  await page.addInitScript(() => {
    requestAnimationFrame(function look() {
      const card = document.querySelector(
        '[data-testid="consent-banner-card"]',
      );
      if (card?.getClientRects().length) sessionStorage.setItem("saw", "yes");
      requestAnimationFrame(look);
    });
  });
  return () => page.evaluate(() => sessionStorage.getItem("saw") === "yes");
};

for (const locale of LOCALES) {
  const home = locale === "en" ? "/" : `/${locale}`;
  const { dir, reject, accept } = TEXT[locale];

  for (const path of [home, `/${locale}/auth/login`]) {
    test(`the cookie banner comes with the page on ${path} in ${locale}`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      const release = await holdScripts(page);
      await page.goto(path, { waitUntil: "commit" });
      const banner = bannerOf(page);
      await expect(banner).toBeInViewport({ ratio: 1 });
      expect(
        await banner.evaluate((card) => getComputedStyle(card).direction),
      ).toBe(dir);
      for (const name of [reject, accept])
        await expect(banner.getByRole("button", { name })).toBeVisible();

      // The page already ends where the banner starts.
      const places = () =>
        page.evaluate(() => {
          const card = document.querySelector(
            '[data-testid="consent-banner-card"]',
          );
          const heading = document.querySelector("h1");
          return [
            document.body.getBoundingClientRect().bottom,
            card?.getBoundingClientRect().top,
            heading?.getBoundingClientRect().top,
          ].map((place) => Math.round(place ?? -1));
        });
      // `fonts.ready` waits for the scripts in Safari.
      await expect
        .poll(() => page.evaluate(() => document.fonts.status))
        .toBe("loaded");
      const before = await places();
      expect(Math.abs(before[0]! - before[1]!)).toBeLessThanOrEqual(1);

      // Nothing moves when the scripts arrive.
      release();
      await expect(page.getByTestId("consent-banner-root")).not.toHaveAttribute(
        "data-early",
      );
      if (path === home) await expect(settingsOf(page)).toBeAttached();
      expect(await places()).toEqual(before);

      await page.addScriptTag({ path: axePath });
      const findings = await page.evaluate(async () => {
        const { axe } = window as unknown as {
          axe: typeof import("axe-core");
        };
        const { violations } = await axe.run(document);
        return violations.map(({ id }) => id);
      });
      expect(findings).toEqual([]);
    });
  }

  test(`the cookie links stay in ${locale}`, async ({ page }) => {
    await page.goto(home);
    const prefix = locale === "en" ? "" : `/${locale}`;
    const expectLinks = async (place: Locator) => {
      const links = place.getByRole("link");
      await expect(links).toHaveCount(2);
      for (const [index, policy] of [
        "privacy-policy",
        "cookie-policy",
      ].entries())
        await expect(links.nth(index)).toHaveAttribute(
          "href",
          `${prefix}/legal/${policy}`,
        );
    };
    await expectLinks(bannerOf(page));
    await buttonOf(page, "customize").click();
    await expectLinks(page.getByRole("dialog"));
  });

  test(`nothing tracks before a choice in ${locale}, and Accept allows it`, async ({
    page,
  }) => {
    const trackers = watchTrackers(page);
    await page.goto(home);
    await expect(settingsOf(page)).toBeAttached();
    await page.waitForLoadState("networkidle");
    expect(trackers).toEqual([]);
    expect(await savedChoice(page)).toBeUndefined();

    await buttonOf(page, "accept").click();
    await expect(bannerOf(page)).toBeHidden();
    await expect.poll(() => trackers.length).toBeGreaterThan(0);
    await expect.poll(() => savedChoice(page)).toBe("1");
  });

  test(`Reject keeps tracking off in ${locale}, also on the next visit`, async ({
    page,
  }) => {
    const trackers = watchTrackers(page);
    await page.goto(home);
    await buttonOf(page, "reject").click();
    await expect(bannerOf(page)).toBeHidden();
    await expect.poll(() => savedChoice(page)).toBe("0");

    const hasShown = await watchForFlash(page);
    await page.goto(page.url());
    await expect(settingsOf(page)).toBeAttached();
    await page.waitForLoadState("networkidle");
    expect(await hasShown()).toBe(false);
    expect(trackers).toEqual([]);
  });
}

for (const [action, saved] of [
  ["reject", "0"],
  ["accept", "1"],
] as const) {
  test(`a press on ${action} before the scripts arrive counts`, async ({
    page,
  }) => {
    const trackers = watchTrackers(page);
    const release = await holdScripts(page);
    await page.goto("/", { waitUntil: "commit" });
    await buttonOf(page, action).click();
    await expect(bannerOf(page)).toBeHidden();
    expect(trackers).toEqual([]);

    release();
    await expect.poll(() => savedChoice(page)).toBe(saved);
    if (action === "accept")
      await expect.poll(() => trackers.length).toBeGreaterThan(0);
    else expect(trackers).toEqual([]);
    await expect(bannerOf(page)).toBeHidden();

    const hasShown = await watchForFlash(page);
    await page.goto(page.url());
    await expect(settingsOf(page)).toBeAttached();
    expect(await hasShown()).toBe(false);
  });
}

for (const { early, other, saved, isPressedLast } of [
  { early: "accept", other: "reject", saved: "0", isPressedLast: false },
  { early: "reject", other: "accept", saved: "1", isPressedLast: false },
  { early: "accept", other: "reject", saved: "1", isPressedLast: true },
  { early: "reject", other: "accept", saved: "0", isPressedLast: true },
] as const)
  test(`the last press wins: ${early} in a slow tab ${isPressedLast ? "after" : "before"} ${other} in another`, async ({
    page,
    context,
  }) => {
    const trackers = watchTrackers(page);
    const release = await holdScripts(page);
    await page.goto("/", { waitUntil: "commit" });
    await expect(bannerOf(page)).toBeVisible();
    if (!isPressedLast) await buttonOf(page, early).click();

    const tab = await context.newPage();
    await tab.goto("/");
    await buttonOf(tab, other).click();
    await expect
      .poll(() => savedChoice(tab))
      .toBe(other === "accept" ? "1" : "0");
    if (isPressedLast) await buttonOf(page, early).click();
    expect(trackers).toEqual([]);

    release();
    await expect(settingsOf(page)).toBeVisible();
    await expect.poll(() => savedChoice(page)).toBe(saved);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500); // a late save would show by now
    expect(await savedChoice(page)).toBe(saved);
    if (saved === "0") expect(trackers).toEqual([]);

    // c15t may ask again in the slow tab: it goes by the cookies the page was
    // requested with. From the next page on, the saved choice counts there too.
    await page.goto(page.url());
    await expect(settingsOf(page)).toBeVisible();
    await expect(bannerOf(page)).toBeHidden();
    expect(await savedChoice(page)).toBe(saved);
    if (saved === "0") expect(trackers).toEqual([]);
  });

test("a broken cookie is no choice: the banner asks, and Reject saves", async ({
  page,
  baseURL,
}) => {
  await page
    .context()
    .addCookies([{ name: "c15t", value: "broken", url: baseURL }]);
  const trackers = watchTrackers(page);
  await page.goto("/");
  await expect(bannerOf(page)).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(trackers).toEqual([]);

  await buttonOf(page, "reject").click();
  await expect(bannerOf(page)).toBeHidden();
  await expect.poll(() => savedChoice(page)).toBe("0");
  expect(trackers).toEqual([]);
});

test("Customize before the scripts arrive opens the settings", async ({
  page,
}) => {
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "commit" });
  await buttonOf(page, "customize").click();
  release();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await savedChoice(page)).toBeUndefined();

  // Closing it is not a choice: the banner is back, with the focus.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(bannerOf(page)).toBeVisible();
  expect(await savedChoice(page)).toBeUndefined();
});

test("the keyboard reaches all three choices", async ({
  page,
  browserName,
}) => {
  await page.goto("/auth/login");
  await expect(page.getByTestId("consent-banner-root")).not.toHaveAttribute(
    "data-early",
  );
  const customize = buttonOf(page, "customize");
  await customize.focus();
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  await page.keyboard.press(tab);
  await expect(buttonOf(page, "reject")).toBeFocused();
  await page.keyboard.press(tab);
  await expect(buttonOf(page, "accept")).toBeFocused();
  await page.keyboard.press(`Shift+${tab}`);
  await page.keyboard.press("Enter");
  await expect(bannerOf(page)).toBeHidden();
  await expect.poll(() => savedChoice(page)).toBe("0");
});

test("the choice can be changed later", async ({ page }) => {
  await page.goto("/");
  await buttonOf(page, "accept").click();
  await expect.poll(() => savedChoice(page)).toBe("1");

  await settingsOf(page).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Reject all" })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect.poll(() => savedChoice(page)).toBe("0");

  const trackers = watchTrackers(page);
  await page.goto(page.url());
  await expect(settingsOf(page)).toBeAttached();
  await page.waitForLoadState("networkidle");
  expect(trackers).toEqual([]);
  await expect(bannerOf(page)).toBeHidden();
});

// c15t goes by the cookie: without it, it asks again.
test("a visitor whose cookie is gone is asked again, and not tracked", async ({
  page,
}) => {
  await page.goto("/");
  await buttonOf(page, "accept").click();
  await expect.poll(() => savedChoice(page)).toBe("1");
  await page.context().clearCookies();

  const trackers = watchTrackers(page);
  await page.goto(page.url());
  await expect(settingsOf(page)).toBeAttached();
  await page.waitForLoadState("networkidle");
  await expect(bannerOf(page)).toBeVisible();
  expect(trackers).toEqual([]);
});

for (const isClosed of [false, true])
  test(`Back keeps the place of a page left before its scripts came (banner ${isClosed ? "closed later" : "open"})`, async ({
    page,
  }) => {
    const release = await holdScripts(page);
    await page.goto("/", { waitUntil: "commit" });
    await expect(page.getByRole("contentinfo")).toBeAttached();
    await page.evaluate(() =>
      document.body.scrollTo({ top: 2500, behavior: "instant" }),
    );
    await page.waitForTimeout(200); // nobody leaves in the same frame
    release();
    await page.evaluate(() => window.location.assign("/contact"));
    await expect(page).toHaveURL(/\/contact$/);
    if (isClosed) {
      await buttonOf(page, "reject").click();
      await expect.poll(() => savedChoice(page)).toBe("0");
    }
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect
      .poll(() =>
        page.evaluate(() => Math.max(scrollY, document.body.scrollTop)),
      )
      .toBe(2500);
  });
