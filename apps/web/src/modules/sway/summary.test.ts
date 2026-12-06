import { describe, expect, it } from "vitest";

import { TREND_WEEKS, weeklyConfirmed } from "./summary";

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 6, 12);

describe("weeklyConfirmed", () => {
  it("returns one zero bucket per week, oldest first, when nothing is confirmed", () => {
    const trend = weeklyConfirmed([], now);
    expect(trend).toHaveLength(TREND_WEEKS);
    expect(trend.every((w) => w.count === 0)).toBe(true);
    expect(trend.at(-1)?.end).toBe(now);
    expect(trend[0]?.start).toBe(now - TREND_WEEKS * 7 * DAY);
  });

  it("counts confirmed dates per rolling week and skips proposed ones", () => {
    const trend = weeklyConfirmed(
      [
        { stage: "confirmed", at: now - 1 * DAY },
        { stage: "confirmed", at: now - 6 * DAY },
        { stage: "proposed", at: now - 2 * DAY },
        { stage: "confirmed", at: now - 8 * DAY },
        { stage: "confirmed", at: now - 7 * 7 * DAY - DAY },
      ],
      now,
    );
    expect(trend.map((w) => w.count)).toEqual([1, 0, 0, 0, 0, 0, 1, 2]);
  });

  it("ignores dates older than the window or in the future", () => {
    const trend = weeklyConfirmed(
      [
        { stage: "confirmed", at: now - TREND_WEEKS * 7 * DAY - 1 },
        { stage: "confirmed", at: now + DAY },
      ],
      now,
    );
    expect(trend.reduce((sum, w) => sum + w.count, 0)).toBe(0);
  });
});
