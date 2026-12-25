import { expect } from "@playwright/test";

import { dismissPreviewConsent } from "../helpers/preview-consent";
import { test } from "../helpers/worker-user";

for (const timezoneId of ["America/Los_Angeles", "Asia/Riyadh"]) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });
    test("dashboard displays the actual appointment in browser-local time", async ({
      page,
      baseURL,
    }) => {
      test.skip(
        !baseURL ||
          !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname),
        "Local synthetic user only",
      );
      const now = Date.now();
      const when = new Date(now + 86_400_000).toISOString();
      const response = await page.request.put(`${baseURL}/api/yovlo/sync`, {
        data: {
          goal: null,
          dates: [{ stage: "confirmed", at: now, when }],
          activity: [],
        },
      });
      expect(response.ok()).toBe(true);
      await page.goto("/dashboard");
      await dismissPreviewConsent(page);
      const expected = await page.evaluate(
        (iso) =>
          new Intl.DateTimeFormat("en", {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
            timeZoneName: "short",
          }).format(new Date(iso)),
        when,
      );
      await expect(page.locator(`time[datetime="${when}"]`)).toHaveText(
        expected,
      );
      const sync = page.locator('time[data-kind="sync"]');
      await expect(sync).toBeVisible();
      const syncIso = await sync.getAttribute("datetime");
      const expectedSync = await page.evaluate(
        (iso) =>
          new Intl.DateTimeFormat("en", {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
            timeZoneName: "short",
          }).format(new Date(iso!)),
        syncIso,
      );
      await expect(sync).toContainText(expectedSync);
    });
  });
}
