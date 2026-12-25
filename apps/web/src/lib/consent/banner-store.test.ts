import { beforeEach, describe, expect, it } from "vitest";

import {
  getBannerState,
  isOutdatedPress,
  pressBanner,
  readSavedConsent,
  setBannerState,
} from "./banner-store";
import { getConsentState } from "./store";

describe("banner store", () => {
  beforeEach(() =>
    setBannerState({ isOpen: true, pressed: null, savedBefore: "" }),
  );

  it.each(["accept", "reject"] as const)(
    "%s closes the banner and waits for c15t",
    (action) => {
      pressBanner(action, "");
      expect(getBannerState()).toMatchObject({
        isOpen: false,
        pressed: action,
      });
      // The press alone allows nothing: only c15t turns measurement on.
      expect(getConsentState().measurement).toBe(false);
    },
  );

  it("customize keeps the banner open under the dialog", () => {
    pressBanner("customize", "");
    expect(getBannerState()).toMatchObject({
      isOpen: true,
      pressed: "customize",
    });
    expect(isOutdatedPress(getBannerState(), "new")).toBe(false);
  });

  it.each([
    ["no cookie, then none", "", "", false],
    ["no cookie, then a choice", "", "new", true],
    ["a broken cookie, still there", "broken", "broken", false],
    ["a choice, then a newer one", "old", "new", true],
  ])("a waiting press: %s", (_, before, now, isOutdated) => {
    for (const action of ["accept", "reject"] as const) {
      pressBanner(action, before);
      expect(isOutdatedPress(getBannerState(), now)).toBe(isOutdated);
    }
  });

  it("reads the c15t cookie only", () => {
    expect(readSavedConsent("a=1; c15t=me=1.x; b=2")).toBe("me=1.x");
    expect(readSavedConsent("c15t-other=1; xc15t=2")).toBe("");
    expect(readSavedConsent("")).toBe("");
  });
});
