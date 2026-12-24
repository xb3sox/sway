import { expect, test } from "@playwright/test";

import type { Page } from "@playwright/test";

const ARABIC_FONT = "IBM Plex Sans Arabic";

/** Lighthouse's slow 4G, so a late font shows up as a late font. */
const SLOW_NETWORK = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const;

/** Opens a page the way a first visitor does: no cache, slow network. */
const visitCold = async (page: Page, path: string) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", SLOW_NETWORK);

  await page.addInitScript(() => {
    const shifts: number[] = [];
    Object.assign(window, { layoutShifts: shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if ("value" in entry && typeof entry.value === "number")
          shifts.push(entry.value);
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  // Late swaps and the consent banner land here.
  await page.waitForTimeout(2_000);

  return cdp;
};

test.describe("Arabic font on a first visit", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "The painted font and network speed come from the DevTools protocol",
  );

  for (const viewport of VIEWPORTS) {
    test(`/ar paints ${ARABIC_FONT} without moving at ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      const cdp = await visitCold(page, "/ar");

      // The font that was painted, not one that only finished loading.
      await cdp.send("DOM.enable");
      await cdp.send("CSS.enable");
      const { root } = await cdp.send("DOM.getDocument");
      for (const selector of ["h1", "main p"]) {
        const { nodeId } = await cdp.send("DOM.querySelector", {
          nodeId: root.nodeId,
          selector,
        });
        const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", {
          nodeId,
        });
        expect(fonts.map((font) => font.familyName)).toContain(ARABIC_FONT);
      }

      const shift = await page.evaluate(() =>
        "layoutShifts" in window && Array.isArray(window.layoutShifts)
          ? window.layoutShifts.reduce<number>((sum, v) => sum + Number(v), 0)
          : Number.NaN,
      );
      test.info().annotations.push({ type: "CLS", description: String(shift) });
      expect(shift).toBeLessThan(0.1);
    });
  }

  for (const path of ["/", "/es"]) {
    test(`${path} does not fetch the Arabic font`, async ({ page }) => {
      const fonts: string[] = [];
      page.on("request", (request) => {
        if (request.resourceType() === "font") fonts.push(request.url());
      });
      await visitCold(page, path);

      const loaded = await page.evaluate(
        (family) =>
          [...document.fonts].filter(
            (font) =>
              font.family.includes(family) && font.status !== "unloaded",
          ).length,
        ARABIC_FONT,
      );
      expect(loaded).toBe(0);
      // Only the Latin face: nothing else is preloaded either.
      expect(fonts).toHaveLength(1);
    });
  }
});
