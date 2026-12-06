/** How long after Upgrade is clicked the panel keeps re-checking the plan. */
export const CHECKOUT_WATCH_MS = 15 * 60_000;
/** How often the plan is re-checked while a checkout may be in progress. */
export const CHECKOUT_POLL_MS = 5_000;

let checkoutStartedAt: number | null = null;

/** Called when the user opens checkout: start watching for the new plan. */
export const markCheckout = (now = Date.now()) => {
  checkoutStartedAt = now;
};

/**
 * Re-check interval for the plan query: poll while a checkout started in
 * this panel is recent and the plan doesn't include Cloud yet; else stop.
 */
export const planRefetchInterval = (
  cloudAi: boolean | undefined,
  startedAt: number | null = checkoutStartedAt,
  now = Date.now(),
): number | false => {
  if (cloudAi === true || startedAt === null) return false;
  return now - startedAt < CHECKOUT_WATCH_MS ? CHECKOUT_POLL_MS : false;
};
