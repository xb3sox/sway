import { expect } from "@playwright/test";

import type { BrowserContext, Page } from "@playwright/test";

/**
 * The site's answer to "may automatic actions run here?", for this browser.
 * The test server sees no country, so on its own it always answers no.
 */
export const answerRegion = async (
  context: BrowserContext,
  page: Page,
  allowed: boolean,
) => {
  // The background's own first check may still be on its way: let it land, or
  // it would overwrite this answer. Its time is saved last.
  await expect
    .poll(
      () =>
        page.evaluate(async () =>
          Object.keys(await chrome.storage.local.get("flagsCheckedAt")),
        ),
      { timeout: 20_000, message: "the background's first check landed" },
    )
    .toEqual(["flagsCheckedAt"]);
  // An idle worker sleeps, and evaluate would wait for its next alarm.
  await page.evaluate(() =>
    chrome.runtime.sendMessage({ type: "wake" }).catch(() => undefined),
  );
  const worker = context.serviceWorkers().at(-1);
  // Every later check in the background gets this answer too.
  await worker?.evaluate((isAllowed) => {
    const answer = {
      "yovlo-automation": isAllowed,
      "yovlo-automation-region": isAllowed,
      "yovlo-photo-openers": true,
    };
    const original = globalThis.fetch;
    globalThis.fetch = (input, init) =>
      (input instanceof Request ? input.url : input.toString()).endsWith(
        "/api/yovlo/flags",
      )
        ? Promise.resolve(Response.json(answer))
        : original(input, init);
  }, allowed);
  await page.evaluate(
    (isAllowed) =>
      chrome.storage.local.set({
        autoRegion: { allowed: isAllowed, at: Date.now() },
        killSwitches: { automation: isAllowed, photos: true },
      }),
    allowed,
  );
};
