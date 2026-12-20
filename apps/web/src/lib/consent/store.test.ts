import { describe, expect, it, vi } from "vitest";

import { getConsentState, setConsentState, subscribeConsent } from "./store";

const openDialog = () => undefined;

describe("consent store", () => {
  it("keeps measurement off until c15t reports", () => {
    expect(getConsentState()).toEqual({ measurement: false, openDialog: null });
  });

  it("notifies on change and skips repeats", () => {
    const listener = vi.fn<() => void>();
    const unsubscribe = subscribeConsent(listener);

    setConsentState({ measurement: true, openDialog });
    setConsentState({ measurement: true, openDialog });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getConsentState().measurement).toBe(true);

    unsubscribe();
    setConsentState({ measurement: false, openDialog: null });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
