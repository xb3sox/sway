import { describe, expect, it } from "vitest";

import { planState } from "./plan-state";

describe("planState", () => {
  it("is Free and mirrored when signed out", () => {
    expect(planState({ signedIn: false, failed: false, stored: true })).toEqual(
      { cloudAi: false, mirror: false },
    );
  });

  it("uses and mirrors a fetched plan", () => {
    expect(
      planState({
        signedIn: true,
        fetched: true,
        failed: false,
        stored: false,
      }),
    ).toEqual({ cloudAi: true, mirror: true });
    expect(
      planState({
        signedIn: true,
        fetched: false,
        failed: false,
        stored: true,
      }),
    ).toEqual({ cloudAi: false, mirror: false });
  });

  it("keeps the last known plan when the check fails (offline)", () => {
    expect(planState({ signedIn: true, failed: true, stored: true })).toEqual({
      cloudAi: true,
      mirror: null,
    });
    expect(planState({ signedIn: false, failed: true, stored: true })).toEqual({
      cloudAi: true,
      mirror: null,
    });
  });
});
