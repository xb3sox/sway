import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db/server", () => ({ db: {} }));

const { fitsLimits } = await import("../queries");
const { LIMITS } = await import("../limits");

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const at = (ms: number) => new Date(ms);

describe("fitsLimits (rolling windows)", () => {
  it("allows up to the burst cap in 10 minutes, then refuses", () => {
    const now = 100 * MIN;
    const past = Array.from({ length: 59 }, (_, i) => at(now - i * 1000));
    expect(fitsLimits(past, LIMITS, at(now))).toBe(true);
    expect(fitsLimits([...past, at(now - 60_000)], LIMITS, at(now))).toBe(
      false,
    );
  });

  it("does not reset at a clock boundary: 60 drafts at 9:59 still count at 10:01", () => {
    const boundary = 600 * MIN; // a whole 10-minute mark
    const justBefore = Array.from({ length: 60 }, () => at(boundary - 1000));
    expect(fitsLimits(justBefore, LIMITS, at(boundary + 1000))).toBe(false);
    // Once 10 minutes have passed since those drafts, room again.
    expect(fitsLimits(justBefore, LIMITS, at(boundary + 10 * MIN))).toBe(true);
  });

  it("enforces the daily cap with no burst in sight", () => {
    const now = 3000 * MIN;
    const spread = Array.from({ length: 600 }, (_, i) =>
      at(now - 20 * MIN - i * MIN),
    );
    expect(fitsLimits(spread, LIMITS, at(now))).toBe(false);
  });

  it("enforces a monthly cap below 30 days of the daily cap", () => {
    const monthly = LIMITS.find((limit) => limit.window === 30 * DAY);
    expect(monthly).toBeDefined();
    const max = monthly?.max ?? 0;
    expect(max).toBeLessThan(30 * 600);
    const now = 100_000 * MIN;
    // Spread over 28 days, a day back: well under the daily cap any day.
    const spread = Array.from({ length: max }, (_, i) =>
      at(now - DAY - Math.floor((i * 28 * DAY) / max)),
    );
    expect(fitsLimits(spread, LIMITS, at(now))).toBe(false);
    // Once the oldest leave the 30-day window, room again.
    expect(fitsLimits(spread, LIMITS, at(now + 2 * DAY))).toBe(true);
  });
});
