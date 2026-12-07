import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";

import type { Page } from "@playwright/test";

/**
 * No WCAG 2.2 AA violation axe can find on the page as it is now
 * (CONSTRAINTS.md: 0 axe violations). One line per failing element: the
 * rule, where, and axe's own data (for contrast: colors and ratio).
 */
export const expectNoA11yViolations = async (page: Page, screen: string) => {
  // Scan the settled screen: a fade still running (a button leaving its
  // disabled state) reads as low contrast. Endless spinners are not waited on.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.playState !== "running" ||
          a.effect?.getComputedTiming().iterations === Infinity,
      ),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    violations.flatMap((v) =>
      v.nodes.map(
        (n) =>
          `${screen}: ${v.id} ${n.target.join(" ")} ${JSON.stringify(n.any[0]?.data ?? "")}`,
      ),
    ),
  ).toEqual([]);
};

const isExtension = (url: string) => url.startsWith("chrome-extension://");

/** Third-party analytics/monitoring hosts: a test build's key may be rejected. */
export const ANALYTICS =
  /^https:\/\/[^/]*(posthog\.com|sentry\.io|google-analytics\.com)\//;

/**
 * The default local AI probes (first-run AI test): Ollama on 11434, LM Studio
 * on 1234. Neither runs in CI, so Chrome logs the refused connection. The
 * panel itself reports "not found".
 */
const LOCAL_AI_PROBE = /^http:\/\/localhost:(11434|1234)\//;

/**
 * Collects console errors, page crashes and failed extension requests. Only a
 * console error raised by a request to a known analytics host (a placeholder
 * key in test builds) or the local AI probe is ignored; anything else stays an
 * error.
 */
export const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("response", (r) => {
    if (r.status() >= 400 && isExtension(r.url()))
      errors.push(`${r.status()} ${r.url()}`);
  });
  page.on("requestfailed", (r) => {
    const reason = r.failure()?.errorText ?? "failed";
    // A load cut short by navigation (reload) is not a missing file.
    if (reason !== "net::ERR_ABORTED" && isExtension(r.url()))
      errors.push(`${reason} ${r.url()}`);
  });
  page.on("console", (m) => {
    const { url } = m.location();
    if (m.type() !== "error" || ANALYTICS.test(url) || LOCAL_AI_PROBE.test(url))
      return;
    errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

/** The theme the panel ships with: the YOVLO orange, in light or dark. */
export const brandTheme = (mode: "light" | "dark") => ({
  mode,
  color: "orange",
  radius: "medium",
  font: "sans",
});

/** The seeded theme is the one applied (mode class and palette). */
export const expectTheme = async (page: Page, mode: "light" | "dark") => {
  await expect(page.locator("html")).toHaveClass(
    new RegExp(String.raw`\b${mode}\b`),
  );
  await expect(page.locator("[data-theme]").first()).toHaveAttribute(
    "data-theme",
    "orange",
  );
};
