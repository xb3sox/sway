import { describe, expect, it } from "vitest";

import { activityList, dayLabels, peakOf, weekCounts } from "./insights-view";

// Local noon on Wed 16 Dec 2026, so the weekday does not depend on the time zone.
const NOW = new Date(2026, 11, 16, 12).getTime();

describe("dayLabels", () => {
  it("ends on today and runs oldest to newest, like perDay", () => {
    expect(dayLabels(NOW, "en").map((d) => d.short)).toEqual([
      "Thu",
      "Fri",
      "Sat",
      "Sun",
      "Mon",
      "Tue",
      "Wed",
    ]);
  });

  it("gives a one-letter form for the bars", () => {
    expect(dayLabels(NOW, "en").map((d) => d.narrow)).toEqual([
      "T",
      "F",
      "S",
      "S",
      "M",
      "T",
      "W",
    ]);
  });

  it("follows the locale", () => {
    expect(dayLabels(NOW, "es")[6]?.short.toLowerCase()).toContain("mi");
  });
});

describe("activityList", () => {
  it("pairs each day with its count, in order", () => {
    expect(activityList(NOW, [3, 0, 1, 0, 0, 2, 5], "en")).toBe(
      "Thu 3, Fri 0, Sat 1, Sun 0, Mon 0, Tue 2, Wed 5",
    );
  });

  it("still lists every day when the week is empty", () => {
    expect(activityList(NOW, [0, 0, 0, 0, 0, 0, 0], "en")).toBe(
      "Thu 0, Fri 0, Sat 0, Sun 0, Mon 0, Tue 0, Wed 0",
    );
  });
});

describe("peakOf", () => {
  it("is never below 1, so an empty week does not divide by zero", () => {
    expect(peakOf([0, 0, 0])).toBe(1);
    expect(peakOf([2, 7, 4])).toBe(7);
  });
});

const at = (day: number, hour: number) =>
  new Date(2026, 11, day, hour).getTime();

describe("weekCounts", () => {
  it("puts each activity under its own calendar day", () => {
    // Tuesday 23:00 belongs to Tuesday even when it is under 24 hours ago.
    const counts = weekCounts(
      [{ at: at(15, 23) }, { at: at(16, 9) }, { at: at(10, 0) }],
      NOW,
    );
    expect(counts).toEqual([1, 0, 0, 0, 0, 1, 1]);
  });

  it("counts something logged a moment after the clock was read as today", () => {
    expect(weekCounts([{ at: NOW + 5_000 }], NOW)[6]).toBe(1);
  });

  it("leaves out anything older than the seven days shown", () => {
    expect(weekCounts([{ at: at(9, 23) }], NOW)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});
