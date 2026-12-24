import { expect, type Page } from "@playwright/test";
import axe from "axe-core";

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** No accessibility problems (WCAG 2.2 AA) in this part of the page. */
export const expectAccessible = async (page: Page, selector = "main") => {
  await page.evaluate(axe.source);
  // Text that is still fading in has less contrast than what people read.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(({ effect }) =>
          Number.isFinite(Number(effect?.getComputedTiming().endTime)),
        )
        .map(({ finished }) => finished),
    ),
  );
  const problems = await page.evaluate(
    async ([context, tags]) => {
      const { violations } = await window.axe.run(context, {
        runOnly: { type: "tag", values: tags },
      });
      return violations.map(({ id, nodes }) => [
        id,
        ...nodes.map(({ html }) => html),
      ]);
    },
    [selector, RULES] as const,
  );
  expect(problems).toEqual([]);
};

declare global {
  interface Window {
    axe: typeof axe;
  }
}
