import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";

import type { Page } from "@playwright/test";

/**
 * No WCAG 2.2 AA violation axe can find on the page as it is now
 * (CONSTRAINTS.md: 0 axe violations). One line per failing element: the
 * rule, where, and axe's own data (for contrast: colors and ratio).
 */
export const expectNoA11yViolations = async (page: Page, screen: string) => {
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
