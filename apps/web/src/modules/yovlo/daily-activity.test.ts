import { describe, expect, it } from "vitest";

import { dailyActivity } from "./daily-activity";

import type { YovloActivityLog } from "./daily-activity";

const label = (end: number) => new Date(end).toISOString().slice(0, 10);

describe("dailyActivity", () => {
  it("puts last night's activity on yesterday, not today", () => {
    // 9:00 in Riyadh (UTC+3); the message went out at 21:00 the evening before.
    const now = Date.parse("2026-12-24T09:00:00+03:00");
    const sent = Date.parse("2026-12-23T21:00:00+03:00");
    const days = dailyActivity(
      [{ kind: "sent", at: sent }],
      now,
      "Asia/Riyadh",
    );

    expect(days.filter((d) => d.sent).map((d) => label(d.end))).toEqual([
      "2026-12-23",
    ]);
  });

  it("uses the user's own calendar day, east and west of UTC", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const activity: YovloActivityLog = [
      { kind: "like", at: Date.parse("2026-12-24T02:00:00Z") },
    ];
    const dayIn = (timeZone: string) =>
      dailyActivity(activity, now, timeZone)
        .filter((d) => d.likes)
        .map((d) => label(d.end));

    expect(dayIn("America/Los_Angeles")).toEqual(["2026-12-23"]);
    expect(dayIn("Asia/Riyadh")).toEqual(["2026-12-24"]);
    expect(dayIn("Pacific/Kiritimati")).toEqual(["2026-12-24"]);
  });

  it("covers 7 different days across a clock change", () => {
    const now = Date.parse("2026-11-02T00:30:00-08:00");
    const days = dailyActivity([], now, "America/Los_Angeles");

    expect(days.map((d) => label(d.end))).toEqual([
      "2026-10-27",
      "2026-10-28",
      "2026-10-29",
      "2026-10-30",
      "2026-10-31",
      "2026-11-01",
      "2026-11-02",
    ]);
  });

  it("counts by kind and leaves out future, older and skipped entries", () => {
    const now = Date.UTC(2026, 11, 23, 12);
    const day = 86_400_000;
    const days = dailyActivity(
      [
        { kind: "sent", at: now },
        { kind: "followUp", at: now - day },
        { kind: "invite", at: now - 2 * day },
        { kind: "like", at: now - 3 * day },
        { kind: "date", at: now - 4 * day },
        { kind: "pass", at: now },
        { kind: "sent", at: now + 1 },
        { kind: "like", at: now - 7 * day },
      ],
      now,
      "UTC",
    );

    expect(days.map((d) => [d.sent, d.likes, d.dates])).toEqual([
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      [1, 0, 0],
      [1, 0, 0],
      [1, 0, 0],
    ]);
  });
});
