import { expect } from "@playwright/test";

import ar from "../../../../packages/i18n/src/translations/ar/extension.json" with { type: "json" };
import en from "../../../../packages/i18n/src/translations/en/extension.json" with { type: "json" };
import es from "../../../../packages/i18n/src/translations/es/extension.json" with { type: "json" };
import { test } from "../fixtures/extension";
import {
  brandTheme,
  expectNoA11yViolations,
  expectTheme,
  watchErrors,
} from "../helpers/a11y";
import { answerRegion } from "../helpers/region";

import type { BrowserContext } from "@playwright/test";

const LOCALES = {
  en: {
    title: "Your AI dating assistant",
    start: "Get started",
    accept: "I understand, accept",
    next: "Next",
    adult: "I am 18 or older",
  },
  ar: {
    title: null,
    start: "ابدأ",
    accept: "فهمت، أوافق",
    next: "التالي",
    adult: "عمري 18 سنة أو أكثر",
  },
} as const;

/** No live call: a bare page stands in for Tinder. */
const fakeTinder = (context: BrowserContext) =>
  context.route(/^https:\/\/([\w-]+\.)?tinder\.com\//, (route) =>
    route.fulfill({ contentType: "text/html", body: "<main>Tinder</main>" }),
  );

test("side panel opens YOVLO's first run", async ({ context, extensionId }) => {
  const page = await context.newPage();

  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(page.getByText("Your AI dating assistant")).toBeVisible({
    timeout: 15_000,
  });

  await page.close();
});

test("first run needs 18+ before it starts, and remembers it", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  const start = page.getByRole("button", { name: "Get started" });
  await expect(start).toBeDisabled({ timeout: 15_000 });
  // The reason sits next to the greyed-out button, and leaves once met.
  const reason = page.getByText("Confirm you are 18 or older to get started.");
  await expect(reason).toBeVisible();
  await expect(start).toHaveAccessibleDescription(
    "Confirm you are 18 or older to get started.",
  );

  await page.getByRole("checkbox", { name: "I am 18 or older" }).click();
  await expect(reason).toHaveCount(0);
  await start.click();
  await expect(page.getByText(/^2\D+4$/)).toBeVisible();
  const { settings } = await page.evaluate(() =>
    chrome.storage.local.get("settings"),
  );
  expect(settings).toMatchObject({ adult: true });

  await page.close();
});

test("auto-swipe asks once for the Tinder risk checkbox", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.evaluate(() =>
    chrome.storage.local.set({
      settings: { onboarded: true, disclosureAccepted: 1, adult: true },
    }),
  );
  await answerRegion(context, page, true);
  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("tab", { name: "Control" }).click();
  await page
    .getByRole("radiogroup", { name: "Swipe" })
    .getByRole("radio", { name: "Auto" })
    .click();

  const turnOn = page.getByRole("button", { name: "Turn on", exact: true });
  await expect(turnOn).toBeDisabled();
  await expectNoA11yViolations(page, "risk checkbox");
  await page
    .getByRole("checkbox", { name: /may break Tinder's terms/ })
    .click();
  await turnOn.click();

  await expect(page.getByRole("checkbox")).toHaveCount(0);
  // The save is async (settings go through the trusted store): wait for it.
  await expect
    .poll(async () => {
      const { settings } = await page.evaluate(() =>
        chrome.storage.local.get("settings"),
      );
      return settings as Record<string, unknown>;
    })
    .toMatchObject({ riskAccepted: true, actions: { swipe: "auto" } });
  expect(errors).toEqual([]);

  await page.close();
});

// Real strings, so the panel and the test can't drift apart.
const COPY = { en, es, ar };

for (const [locale, copy] of Object.entries(COPY))
  for (const isOffered of [false, true])
    test(`first run tells the truth, start to finish (${locale}, automatic actions ${isOffered ? "offered" : "not offered"})`, async ({
      context,
      extensionId,
    }, testInfo) => {
      test.slow(); // four steps, then Finish opens a (fake) Tinder tab in front
      await fakeTinder(context);
      const page = await context.newPage();
      const errors = watchErrors(page);
      const shot = (step: number) =>
        page.screenshot({
          path: testInfo.outputPath(
            `first-run-${step}-${locale}-${isOffered ? "out" : "in"}.png`,
          ),
          fullPage: true,
        });
      await page.setViewportSize({ width: 380, height: 760 });
      await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      await page.evaluate((data) => chrome.storage.local.set(data), {
        settings: { locale },
        uiLocale: locale,
      });
      await answerRegion(context, page, isOffered);
      await page.reload();

      // Step 1, before any mode: the ban risk, and the 18+ checkbox.
      await expect(page.getByText(copy.onb.tinderDesc)).toBeVisible();
      await expect(
        page.getByText(isOffered ? copy.onb.controlDesc : copy.onb.controlAsk),
      ).toBeVisible();
      const modes = page.getByRole("radiogroup", { name: copy.mode.label });
      await expect(modes).toHaveCount(0);
      const start = page.getByRole("button", { name: copy.onb.start });
      await expect(start).toBeDisabled();
      await shot(1);
      await page.getByRole("checkbox", { name: copy.onb.adult }).click();
      await start.click();
      await page.getByRole("button", { name: copy.disclosure.accept }).click();
      await page.getByRole("button", { name: copy.onb.next }).click();

      // Step 4: the mode, and a usage switch that is off and not "anonymous".
      await expect(modes).toBeVisible();
      await expect(modes.getByRole("radio")).toHaveCount(isOffered ? 2 : 1);
      await expect(page.getByText(copy.mode.region)).toHaveCount(
        isOffered ? 0 : 1,
      );
      await expect(page.getByText(copy.settings.usageDesc)).toBeVisible();
      await expect(
        page.getByRole("switch", { name: copy.settings.usage }),
      ).not.toBeChecked();
      await shot(4);
      await page.getByRole("button", { name: copy.onb.finish }).click();
      await expect(
        page.getByRole("button", { name: copy.settings.title }),
      ).toBeVisible({ timeout: 15_000 });
      expect(errors).toEqual([]);
      await page.close();
    });

for (const [locale, copy] of Object.entries(COPY))
  test(`Autopilot goes back to Copilot where it is not offered (${locale})`, async ({
    context,
    extensionId,
  }, testInfo) => {
    test.slow();
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 380, height: 760 });
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate((data) => chrome.storage.local.set(data), {
      settings: {
        onboarded: true,
        disclosureAccepted: 1,
        adult: true,
        riskAccepted: true,
        locale,
      },
      uiLocale: locale,
    });
    await answerRegion(context, page, true);
    await page.reload();
    await page.getByRole("button", { name: copy.settings.title }).click();
    await page.getByRole("tab", { name: copy.settings.tab.safety }).click();
    const modes = page.getByRole("radiogroup", { name: copy.mode.label });
    await modes.getByRole("radio").nth(1).click();
    await page.getByRole("button", { name: copy.mode.autopilotOn }).click();
    const saved = () =>
      page.evaluate(async () => {
        const { settings } = await chrome.storage.local.get("settings");
        return (settings as { actions?: unknown }).actions;
      });
    await expect.poll(saved).toMatchObject({ swipe: "auto", chat: "auto" });
    // It runs only once a check that started after the tap is done: at once.
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const { settings, checkedFor } = await chrome.storage.local.get([
            "settings",
            "checkedFor",
          ]);
          const id = (settings as { asked?: { auto?: string } }).asked?.auto;
          return Boolean(
            id && (checkedFor as string[] | undefined)?.includes(id),
          );
        }),
      )
      .toBe(true);

    await answerRegion(context, page, false);

    await expect
      .poll(saved)
      .toEqual({ swipe: "off", chat: "ask", followUp: "ask", askOut: "ask" });
    await expect(modes.getByRole("radio")).toHaveCount(1);
    await expect(
      page.getByRole("radiogroup", { name: copy.action.swipe, exact: true }),
    ).toHaveCount(0);
    // Once with the mode, and once on top of the screen.
    await expect(page.getByText(copy.mode.region)).toHaveCount(2, {
      timeout: 15_000,
    });
    await expectNoA11yViolations(page, `copilot only ${locale}`);
    await page.screenshot({
      path: testInfo.outputPath(`copilot-only-${locale}.png`),
      fullPage: true,
    });
    await page.getByRole("button", { name: copy.account.dismiss }).click();
    await expect(page.getByText(copy.mode.region)).toHaveCount(1);
    expect(errors).toEqual([]);
    await page.close();
  });

for (const [locale, l] of Object.entries(LOCALES))
  for (const mode of ["light", "dark"] as const)
    test(`every first-run step is accessible (${locale}, ${mode})`, async ({
      context,
      extensionId,
    }) => {
      test.slow(); // an axe scan per screen
      const page = await context.newPage();
      const errors = watchErrors(page);
      await page.setViewportSize({ width: 380, height: 760 });
      await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      // The shipped theme, set explicitly: a checked-in default may differ.
      await page.evaluate((data) => chrome.storage.local.set(data), {
        settings: { locale },
        uiLocale: locale,
        theme: brandTheme(mode),
      });
      await page.reload();
      await expectTheme(page, mode);
      if (l.title) await expect(page.getByText(l.title)).toBeVisible();

      // Four steps: welcome, data disclosure (Accept), connect, mode.
      const names = [l.start, l.accept];
      for (let step = 1; step <= 4; step += 1) {
        await expect(
          page.getByText(new RegExp(String.raw`^${step}\D+4$`)),
        ).toBeVisible();
        await expectNoA11yViolations(page, `first run ${step}`);
        expect(errors).toEqual([]);
        if (step === 1)
          await page.getByRole("checkbox", { name: l.adult }).click();
        if (step < 4)
          await page
            .getByRole("button", { name: names[step - 1] ?? l.next })
            .click();
      }

      await page.close();
    });

test("a data-practice change asks an onboarded user to accept again", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  // Onboarded, but accepted an older disclosure (or none).
  await page.evaluate((data) => chrome.storage.local.set(data), {
    settings: { onboarded: true, disclosureAccepted: 0, locale: "en" },
  });
  await page.reload();
  const accept = page.getByRole("button", { name: "I understand, accept" });
  await expect(accept).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Read the privacy policy" }),
  ).toBeVisible();
  await expectNoA11yViolations(page, "data disclosure");
  await accept.click();
  await expect(accept).toBeHidden();
  await page.close();
});

test("finishing the first run takes Tinder off the profile page", async ({
  context,
  extensionId,
}) => {
  await fakeTinder(context);
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  const tinder = await context.newPage();
  await tinder.goto("https://tinder.com/app/profile");

  await page.getByRole("checkbox", { name: LOCALES.en.adult }).click();
  for (const name of [LOCALES.en.start, LOCALES.en.accept, "Next", "Finish"])
    await page.getByRole("button", { name, exact: true }).click();

  await expect(tinder).toHaveURL("https://tinder.com/app/recs", {
    timeout: 15_000, // waits for a profile import first
  });
  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
});
