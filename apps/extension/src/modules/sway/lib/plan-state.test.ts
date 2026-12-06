import { describe, expect, it } from "vitest";

import { planState } from "./plan-state";

const base = { stored: true, storedFor: "a" };

describe("planState", () => {
  it("is Free and mirrored when signed out", () => {
    expect(planState({ ...base, userId: null, failed: false })).toEqual({
      cloudAi: false,
      mirror: false,
    });
  });

  it("uses and mirrors a fetched plan", () => {
    expect(
      planState({ ...base, userId: "a", fetched: true, failed: false }),
    ).toEqual({ cloudAi: true, mirror: true });
    expect(
      planState({ ...base, userId: "a", fetched: false, failed: true }),
    ).toEqual({ cloudAi: false, mirror: false });
  });

  it("keeps the last known plan when the check fails (offline)", () => {
    expect(planState({ ...base, userId: "a", failed: true })).toEqual({
      cloudAi: true,
      mirror: null,
    });
  });

  it("never writes when the session check fails", () => {
    expect(planState({ ...base, userId: null, failed: true })).toEqual({
      cloudAi: false,
      mirror: null,
    });
  });

  it("never carries another account's plan over", () => {
    expect(planState({ ...base, userId: "b", failed: true })).toEqual({
      cloudAi: false,
      mirror: false,
    });
  });
});
