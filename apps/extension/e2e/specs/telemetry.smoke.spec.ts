import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { ANALYTICS } from "../helpers/a11y";

import type { BrowserContext } from "@playwright/test";

/** Long enough for a panel's start-up requests (config, flags) to go out. */
const QUIET_MS = 3_000;

/** Every request to an analytics or monitoring host, from any extension page. */
const watchTelemetry = (context: BrowserContext) => {
  const hits: string[] = [];
  context.on("request", (r) => {
    if (ANALYTICS.test(r.url())) hits.push(r.url());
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

  test("a set-up panel contacts no analytics or monitoring host", async ({
    context,
    extensionId,
  }) => {
    const hits = watchTelemetry(context);
    const page = await context.newPage();

    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate((data) => chrome.storage.local.set(data), {
      settings: { onboarded: true, locale: "en" },
    });
    await page.reload();
    await expect(page.getByRole("radiogroup", { name: "Mode" })).toBeVisible();
    await page.waitForTimeout(QUIET_MS);

    expect(hits).toEqual([]);
    await page.close();
  });
});
