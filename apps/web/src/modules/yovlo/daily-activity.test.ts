import { describe, expect, it } from "vitest";

import { dailyActivity } from "./daily-activity";
import { summarize } from "./summary";

import type { YovloSyncInput } from "@workspace/api/schema";
describe("dailyActivity", () => {
  it("sums exactly to the displayed rolling weekly activity, excluding future and old events", () => {
    const now = Date.UTC(2026, 11, 23, 12);
    const day = 86_400_000;
    const activity: YovloSyncInput["activity"] = [
      { kind: "sent", at: now },
      { kind: "followUp", at: now - day },
      { kind: "invite", at: now - 2 * day },
      { kind: "like", at: now - 3 * day },
      { kind: "date", at: now - 4 * day },
      { kind: "sent", at: now + 1 },
      { kind: "like", at: now - 7 * day },
    ];
    const rows = dailyActivity(activity, now);
    expect(rows).toHaveLength(7);
    expect(rows.at(-1)?.sent).toBe(1);
    const totals = rows.reduce(
      (sum, r) => ({
        sent: sum.sent + r.sent,
        likes: sum.likes + r.likes,
        dates: sum.dates + r.dates,
      }),
      { sent: 0, likes: 0, dates: 0 },
    );
    expect(totals).toEqual({ sent: 3, likes: 1, dates: 1 });
    expect(totals).toEqual(
      summarize({ activity, dates: [], goal: null }, now).week,
    );
  });
});
