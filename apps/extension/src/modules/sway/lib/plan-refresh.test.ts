import { describe, expect, it } from "vitest";

import {
  CHECKOUT_POLL_MS,
  CHECKOUT_WATCH_MS,
  markCheckout,
  planRefetchInterval,
} from "./plan-refresh";

describe("planRefetchInterval", () => {
  it("doesn't poll before Upgrade is clicked", () => {
    expect(planRefetchInterval(false, null, 1_000)).toBe(false);
  });

  it("polls after checkout opens until the plan shows up", () => {
    expect(planRefetchInterval(false, 1_000, 2_000)).toBe(CHECKOUT_POLL_MS);
    expect(planRefetchInterval(undefined, 1_000, 2_000)).toBe(CHECKOUT_POLL_MS);
    expect(planRefetchInterval(true, 1_000, 2_000)).toBe(false);
  });

  it("stops polling once the checkout window passes", () => {
    expect(planRefetchInterval(false, 0, CHECKOUT_WATCH_MS)).toBe(false);
  });

  it("uses the checkout marked in this panel", () => {
    markCheckout(10_000);
    expect(planRefetchInterval(false, undefined, 11_000)).toBe(
      CHECKOUT_POLL_MS,
    );
  });
});
