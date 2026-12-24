/**
 * How the site under test was built. The build and the tests read the same
 * environment, so each run checks its own state; CI runs one build before
 * launch and one after (`e2e-web.yml`).
 */
export const storeUrl = process.env.NEXT_PUBLIC_CHROME_STORE_URL ?? "";
export const isPlusOnSale =
  process.env.NEXT_PUBLIC_BILLING_PLUS_ON_SALE === "on";
export const premiumPriceId =
  process.env.NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID ?? "";
