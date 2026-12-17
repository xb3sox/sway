import { describe, expect, it } from "vitest";

import { insightsOf } from "./journey";
import {
  dateActionOf,
  dayLabelsOf,
  howSoon,
  insightNumbersOf,
  matchRowsOf,
  nextDateOf,
} from "./screen-views";

import type { Conversation } from "./storage";

type DateStage = NonNullable<Conversation["date"]>["stage"];

const H = 3_600_000;
// A Wednesday, 10:00 local time.
const NOW = new Date(2026, 11, 16, 10, 0).getTime();

const convo = (
  name: string,
  extra: Partial<Conversation> = {},
): Conversation => ({
  matchId: name,
  name,
  messages: [],
  updatedAt: 0,
  ...extra,
});

const dated = (name: string, stage: DateStage, when?: number) =>
  convo(name, {
    date: {
      stage,
      at: 0,
      when: when === undefined ? undefined : new Date(when).toISOString(),
    },
  });

describe("howSoon", () => {
  it("counts hours on the same day", () => {
    expect(howSoon(NOW + 3 * H, "en", NOW)).toBe("in 3 hours");
  });

  it("says tomorrow by calendar day, even under 24 hours away", () => {
    expect(howSoon(NOW + 20 * H, "en", NOW)).toBe("tomorrow");
  });

  it("counts days further out", () => {
    expect(howSoon(NOW + 3 * 24 * H, "en", NOW)).toBe("in 3 days");
  });

  it("counts minutes within the hour, and says now under a minute", () => {
    expect(howSoon(NOW + 25 * 60_000, "en", NOW)).toBe("in 25 minutes");
    expect(howSoon(NOW + 20_000, "en", NOW)).toBe("now");
  });

  it("speaks the panel's language", () => {
    expect(howSoon(NOW + 20 * H, "es", NOW)).toBe("mañana");
    expect(howSoon(NOW + 20 * H, "ar", NOW)).toBe("غدًا");
  });
});

describe("nextDateOf", () => {
  it("skips dates without a readable day", () => {
    const list = [dated("A", "proposed"), dated("B", "confirmed", NOW + H)];
    expect(nextDateOf(list, NOW)?.name).toBe("B");
  });

  it("skips a date that already started (still listed as upcoming)", () => {
    const list = [
      dated("A", "confirmed", NOW - 2 * H),
      dated("B", "confirmed", NOW + H),
    ];
    expect(nextDateOf(list, NOW)?.name).toBe("B");
  });

  it("is null when no date has a day", () => {
    expect(nextDateOf([dated("A", "proposed")], NOW)).toBeNull();
  });
});

describe("dateActionOf", () => {
  it("asks for a day first", () => {
    expect(dateActionOf(dated("A", "proposed"))).toBe("setDay");
  });

  it("asks to confirm a pending date with a day", () => {
    expect(dateActionOf(dated("A", "proposed", NOW + H))).toBe("confirm");
  });

  it("opens the chat for a confirmed date", () => {
    expect(dateActionOf(dated("A", "confirmed", NOW + H))).toBe("open");
  });
});

describe("matchRowsOf", () => {
  it("puts drafts first and keeps the rest in order", () => {
    const draft = { text: "Hi", at: 0 };
    const rows = matchRowsOf([
      convo("A"),
      convo("B", { draft }),
      convo("C"),
      convo("D", { draft }),
    ]);
    expect(rows.map((c) => c.name)).toEqual(["B", "D", "A", "C"]);
  });
});

describe("insightNumbersOf", () => {
  const week = (kinds: Array<"like" | "pass" | "sent" | "date">) =>
    insightsOf(
      kinds.map((kind, i) => ({ kind, name: "x", at: NOW - i * 1000 })),
      [],
      NOW,
    );

  it("leaves zeros out", () => {
    const numbers = insightNumbersOf(week(["like", "pass"]));
    expect(numbers).toEqual([{ kind: "swiped", value: 2 }]);
  });

  it("leads with dates, then messages, then swipes", () => {
    const numbers = insightNumbersOf(week(["date", "sent", "like"]));
    expect(numbers.map((n) => n.kind)).toEqual(["dates", "sent", "swiped"]);
  });

  it("is empty for an empty week", () => {
    expect(insightNumbersOf(week([]))).toEqual([]);
  });
});

describe("dayLabelsOf", () => {
  it("names 7 days ending today", () => {
    const labels = dayLabelsOf("en", NOW, "long");
    expect(labels).toHaveLength(7);
    expect(labels.at(-1)).toBe("Wednesday");
    expect(labels[0]).toBe("Thursday");
  });

  it("matches the chart's calendar-day buckets", () => {
    // Tuesday 20:00, seen Wednesday 10:00: Tuesday's bar, not Wednesday's.
    const tuesdayEvening = new Date(2026, 11, 15, 20, 0).getTime();
    const i = insightsOf(
      [{ kind: "like", name: "x", at: tuesdayEvening }],
      [],
      NOW,
    );
    const labels = dayLabelsOf("en", NOW, "long");
    expect(labels[i.perDay.indexOf(1)]).toBe("Tuesday");
    expect(i.perDay.at(-1)).toBe(0);
  });

  it("uses one-letter names under the bars by default", () => {
    expect(dayLabelsOf("en", NOW).join("")).toBe("TFSSMTW");
  });
});
