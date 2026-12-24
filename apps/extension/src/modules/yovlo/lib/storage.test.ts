import { describe, expect, it } from "vitest";

import { countSince, toSnapshot } from "./storage";

import type { Conversation } from "./storage";

const chat = (date?: Conversation["date"]): Conversation => ({
  matchId: "m1",
  name: "Lina",
  messages: [{ role: "them", content: "hey" }],
  updatedAt: 1,
  ...(date && { date }),
});

describe("toSnapshot", () => {
  it("uploads no names, chats or places", () => {
    const snap = toSnapshot(
      {
        text: "find someone",
        targetDates: 3,
        deadline: "2027-01-01",
        createdAt: 1,
      },
      [chat({ stage: "confirmed", at: 5, when: "2026-12-01", place: "Cafe" })],
      [{ kind: "superLike", name: "Lina", at: 2, via: "auto" }],
    );

    expect(snap).toEqual({
      goal: {
        targetDates: 3,
        datesDone: 0,
        deadline: "2027-01-01",
        createdAt: 1,
      },
      dates: [{ stage: "confirmed", at: 5, when: "2026-12-01" }],
      activity: [{ kind: "like", at: 2, via: "auto" }],
    });
    expect(JSON.stringify(snap)).not.toMatch(/Lina|hey|Cafe|find someone/);
  });

  it("never uploads the match id a send keeps on this device", () => {
    const sent = {
      kind: "sent" as const,
      name: "Sara",
      matchId: "id-1",
      at: 3,
      via: "auto" as const,
    };
    const { activity } = toSnapshot(null, [], [sent]);
    expect(activity).toEqual([{ kind: "sent", at: 3, via: "auto" }]);
    // Usage stats: counts only.
    const stats = countSince([sent], 0);
    expect(stats).toEqual([{ kind: "sent", via: "auto", count: 1 }]);
  });

  it("keeps the newest 200 dates", () => {
    const chats = Array.from({ length: 205 }, (_, i) =>
      chat({ stage: "proposed", at: i }),
    );
    const { dates } = toSnapshot(null, chats, []);

    expect(dates.map((d) => d.at)).toEqual(
      Array.from({ length: 200 }, (_, i) => 204 - i),
    );
  });
});
