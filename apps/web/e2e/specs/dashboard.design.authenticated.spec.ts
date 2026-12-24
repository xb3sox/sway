import { expect } from "@playwright/test";

import { dismissPreviewConsent } from "../helpers/preview-consent";
import { test } from "../helpers/worker-user";

// Synthetic, strict anonymous snapshot; no names, chats or real user data.
test("dashboard prioritizes sync and dates without mobile overflow", async ({
  page,
  baseURL,
}, testInfo) => {
  test.skip(
    !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname),
    "Synthetic snapshot requires the local test server",
  );
  const now = Date.now();
  const response = await page.request.put(`${baseURL}/api/yovlo/sync`, {
    data: {
      goal: {
        targetDates: 3,
        datesDone: 1,
        deadline: new Date(now + 7 * 86_400_000).toISOString(),
        createdAt: now,
      },
      dates: [
        {
          stage: "confirmed",
          at: now,
          when: new Date(now + 86_400_000).toISOString(),
        },
      ],
      activity: [
        { kind: "sent", at: now },
        { kind: "like", at: now },
        { kind: "date", at: now },
        ...[3, 7, 4, 8, 5, 9].flatMap((n, i) =>
          Array.from({ length: n }, (_, j) => ({
            kind: j % 3 === 0 ? "like" : "sent",
            at: now - (i + 1) * 86_400_000 - j * 1000,
          })),
        ),
      ],
    },
  });
  expect(response.ok()).toBe(true);
  for (const size of [
    { width: 320, height: 780 },
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/dashboard");
    const reject = page.getByRole("button", {
      name: "Reject all",
      exact: true,
    });
    if (await reject.isVisible({ timeout: 1000 }).catch(() => false)) {
      await reject.click();
      await expect(reject).toBeHidden();
    }
    await expect(
      page.getByRole("heading", { name: /Last synced/ }),
    ).toBeVisible();
    await expect(page.getByText(/Data may be out of date/)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Open Tinder" }),
    ).toHaveAttribute("href", "https://tinder.com/app/recs");
    await expect(page.getByRole("progressbar")).toBeVisible();
    await expect(page.getByText("1 / 3", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Upcoming dates", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Activity over time" }),
    ).toBeVisible();
    await expect(
      page.locator("[data-slot=chart] .recharts-surface").first(),
    ).toBeVisible();
    await page
      .locator(".recharts-bar-rectangle")
      .filter({ visible: true })
      .first()
      .hover();
    await expect(page.locator(".recharts-tooltip-wrapper")).toBeVisible();
    await page.mouse.move(0, 0);
    const activityChart = page.getByRole("group", {
      name: "Activity over time",
      exact: true,
    });
    if (size.width < 640) {
      const metric = activityChart.getByRole("combobox");
      await expect(metric).toHaveValue("sent");
      await metric.selectOption("likes");
      await expect(
        activityChart.getByRole("columnheader", { name: "Likes", exact: true }),
      ).toHaveCount(1);
      await metric.selectOption("all");
    } else {
      await activityChart
        .getByRole("button", { name: "Messages", exact: true })
        .click();
      await expect(
        activityChart.getByRole("button", { name: "Messages", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        activityChart.getByRole("columnheader", { name: "Likes", exact: true }),
      ).toHaveCount(0);
      await activityChart
        .getByRole("button", { name: "All", exact: true })
        .click();
    }
    await expect(
      activityChart.getByRole("columnheader", { name: "Likes", exact: true }),
    ).toHaveCount(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    expect(overflow).toBe(false);
    await dismissPreviewConsent(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    if (size.width === 1440) {
      const rect = await activityChart.boundingBox();
      expect(rect && rect.y + rect.height <= size.height).toBe(true);
    }
    await page.screenshot({
      animations: "disabled",
      path: testInfo.outputPath(`dashboard-${size.width}.png`),
      fullPage: size.width === 1440,
    });
  }
  await page
    .context()
    .addCookies([{ name: "locale", value: "ar", url: baseURL! }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByText("1 / 3", { exact: true })).toHaveAttribute(
    "dir",
    "ltr",
  );
  await dismissPreviewConsent(page);
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("dashboard-ar-390.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard");
  await expect(page.locator('[data-slot="personal-sidebar"]')).toBeVisible();
  await dismissPreviewConsent(page);
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("dashboard-ar-desktop.png"),
    fullPage: true,
  });
  await page
    .context()
    .addCookies([{ name: "locale", value: "en", url: baseURL! }]);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Switch light or dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await dismissPreviewConsent(page);
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("dashboard-dark.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Switch light or dark" }).click();
  await page
    .context()
    .addCookies([{ name: "locale", value: "ar", url: baseURL! }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/settings");
  const selector = page.getByRole("combobox").first();
  await selector.click();
  const popup = page.getByRole("listbox");
  await expect(popup).toBeVisible();
  expect(await popup.evaluate((el) => getComputedStyle(el).direction)).toBe(
    "rtl",
  );
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  await expect(selector).toBeFocused();
  await page
    .context()
    .addCookies([{ name: "locale", value: "en", url: baseURL! }]);
  const deleted = await page.request.delete(`${baseURL}/api/yovlo/sync`, {
    headers: { Origin: baseURL! },
  });
  expect(deleted.ok()).toBe(true);
  expect(
    await (await page.request.get(`${baseURL}/api/yovlo/sync`)).json(),
  ).toBeNull();
  await page.goto("/dashboard");
  await expect(
    page.getByText("Nothing synced yet", { exact: true }),
  ).toBeVisible();
  await dismissPreviewConsent(page);
  await page.screenshot({
    path: testInfo.outputPath("dashboard-empty.png"),
    fullPage: true,
    animations: "disabled",
  });
});
