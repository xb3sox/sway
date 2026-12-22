import { describe, expect, it } from "vitest";

import { planSummary, dayKey, slotError } from "./plan-view";

const WHEN = new Date(2031, 4, 10, 19, 0, 0).toISOString();

describe("slotError", () => {
  const now = Date.parse("2031-05-10T12:00:00Z");
  it("rejects invalid, current and expired times", () => {
    for (const when of ["?", "2031-05-10T12:00:00Z", "2031-05-10T11:00:00Z"])
      expect(slotError(when, [], now)).toBe("plan.future");
  });
  it("compares actual start times across time zones", () => {
    const other = "2031-05-10T19:00:00+03:00";
    expect(slotError("2031-05-10T16:00:00Z", [other], now)).toBe(
      "plan.conflict",
    );
    expect(
      slotError("2031-05-10T17:00:00Z", [undefined, other], now),
    ).toBeNull();
  });
});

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
