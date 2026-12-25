import { beforeEach, describe, expect, it } from "vitest";

import { getBannerState, pressBanner, setBannerState } from "./banner-store";
import { getConsentState } from "./store";

describe("banner store", () => {
  beforeEach(() => setBannerState({ isOpen: true, pressed: null }));

  it.each(["accept", "reject"] as const)(
    "%s closes the banner and waits for c15t",
    (action) => {
      pressBanner(action);
      expect(getBannerState()).toEqual({ isOpen: false, pressed: action });
      // The press alone allows nothing: only c15t turns measurement on.
      expect(getConsentState().measurement).toBe(false);
    },
  );

  it("customize keeps the banner open under the dialog", () => {
    pressBanner("customize");
    expect(getBannerState()).toEqual({ isOpen: true, pressed: "customize" });
  });
});
