import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { ANALYTICS } from "../helpers/a11y";

import type { BrowserContext, Request } from "@playwright/test";

interface StoredConsent {
  settings?: { onboarded?: boolean; disclosureAccepted?: number };
  telemetryConsent?: boolean;
  cloudConsent?: string | null;
}

/** Long enough for a panel's start-up requests (config, flags) to go out. */
const QUIET_MS = 3_000;

/**
 * Sent by the extension: its service worker or one of its pages. The web
 * app's own pages (the welcome tab opened on install) have their own consent.
 */
const fromExtension = (r: Request) =>
  r.serviceWorker() !== null ||
  r.frame().url().startsWith("chrome-extension://");

/** Every request to an analytics or monitoring host, from any extension page. */
const watchTelemetry = (context: BrowserContext) => {
  const hits: string[] = [];
  context.on("request", (r) => {
    if (ANALYTICS.test(r.url()) && fromExtension(r)) hits.push(r.url());
  });
  return hits;
};

test.describe("usage stats off (no opt-in yet)", () => {
  test("first run contacts no analytics or monitoring host", async ({
    context,
    extensionId,
  }) => {
    const hits = watchTelemetry(context);
    const page = await context.newPage();

    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await expect(page.getByText("Your AI dating assistant")).toBeVisible({
      timeout: 15_000,
    });
    await page.waitForTimeout(QUIET_MS);

    expect(hits).toEqual([]);
    await page.close();
  });

  test("skipping the first-run privacy step keeps both opt-ins off", async ({
    context,
    extensionId,
  }) => {
    const hits = watchTelemetry(context);
    const page = await context.newPage();

    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate((data) => chrome.storage.local.set(data), {
      settings: { locale: "en" },
    });
    await page.reload();
    await page.getByRole("checkbox", { name: "I am 18 or older" }).click();
    await page.getByRole("button", { name: "Get started" }).click();
    await page.getByRole("button", { name: "I understand, accept" }).click();
    for (let step = 2; step < 5; step += 1)
      await page.getByRole("button", { name: "Next" }).click();

    // The optional step: both switches shown, both off.
    const usage = page.getByRole("switch", { name: "Help improve YOVLO" });
    const cloud = page.getByRole("switch", {
      name: "Use YOVLO Cloud for drafts",
    });
    await expect(usage).not.toBeChecked();
    await expect(cloud).not.toBeChecked();

    // Skip it (Next, nothing touched), then finish.
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Finish" }).click();
    const read = () =>
      page.evaluate(() =>
        chrome.storage.local.get<StoredConsent>([
          "settings",
          "telemetryConsent",
          "cloudConsent",
        ]),
      );
    await expect
      .poll(async () => (await read()).settings?.onboarded)
      .toBe(true);
    await page.waitForTimeout(QUIET_MS);

    const stored = await read();
    expect(stored.telemetryConsent ?? false).toBe(false);
    expect(stored.cloudConsent ?? null).toBeNull();
    expect(hits).toEqual([]);
    await page.close();
  });

  test("a set-up panel contacts no analytics or monitoring host", async ({
    context,
    extensionId,
  }) => {
    const hits = watchTelemetry(context);
    const page = await context.newPage();

    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate((data) => chrome.storage.local.set(data), {
      settings: { onboarded: true, disclosureAccepted: 1, locale: "en" },
    });
    await page.reload();
    await expect(page.getByRole("radiogroup", { name: "Mode" })).toBeVisible();
    await page.waitForTimeout(QUIET_MS);

    expect(hits).toEqual([]);
    await page.close();
  });
});
