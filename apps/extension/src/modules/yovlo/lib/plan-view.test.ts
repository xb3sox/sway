import { describe, expect, it } from "vitest";

import { planSummary, dayKey } from "./plan-view";

const WHEN = new Date(2031, 4, 10, 19, 0, 0).toISOString();

describe("planSummary", () => {
  it("reads back the day and the place", () => {
    const s = planSummary(WHEN, "  Blue Café ", "en");
    expect(s?.place).toBe("Blue Café");
    expect(s?.when).toContain("Saturday");
    expect(s?.when).toContain("May");
    expect(s?.when).toContain("10");
  });

  it("has no place when none was typed", () => {
    expect(planSummary(WHEN, "   ", "en")?.place).toBeNull();
  });

  it("is null when the day is unreadable", () => {
    expect(planSummary("Sat 7 pm", "Café", "en")).toBeNull();
    expect(planSummary(undefined, "Café", "en")).toBeNull();
  });
});

describe("dayKey", () => {
  it("is the local calendar day, even just after midnight", () => {
    expect(dayKey(new Date(2031, 0, 5, 0, 30))).toBe("2031-01-05");
    expect(dayKey(new Date(2031, 11, 31, 23, 59))).toBe("2031-12-31");
  });

  it("reads back as the same local day", () => {
    const key = dayKey(new Date(2031, 4, 9, 1, 0));
    expect(new Date(`${key}T19:00`).getDate()).toBe(9);
  });
});
