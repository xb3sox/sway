import { expect, type Page } from "@playwright/test";

/**
 * Auto-dismiss the c15t consent banner when it would intercept clicks.
 * Cache Components keeps overlays more sticky across navigations, so auth
 * flows need this for reliable submit clicks.
 */
export const installConsentBannerHandler = async (page: Page) => {
  await page.addLocatorHandler(
    page.getByTestId("consent-banner-root"),
    async () => {
      await page.getByRole("button", { name: /accept all/i }).click();
    },
  );
};

/**
 * Answer the cookie banner before pressing anything it covers. It opens some
 * time after the page does, so it can slide under a click already on its way.
 */
export const acceptCookies = async (page: Page) => {
  await page.getByRole("button", { name: /accept all/i }).click();
  await expect(page.getByTestId("consent-banner-root")).toBeHidden();
};
