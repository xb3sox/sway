import type { Page } from "@playwright/test";

/** Only for synthetic local screenshots; reject optional consent, then wait for dismissal. */
export async function dismissPreviewConsent(page: Page) {
  const reject = page.getByRole("button", {
    name: /Reject all|رفض الكل|Rechazar todo/i,
  });
  if (
    await reject.waitFor({ state: "visible", timeout: 1800 }).then(
      () => true,
      () => false,
    )
  ) {
    await reject.click();
    await reject.waitFor({ state: "hidden" });
    // The banner closes at once; the choice is saved when c15t has loaded.
    await page.waitForFunction(() => document.cookie.includes("c15t="));
  }
}
