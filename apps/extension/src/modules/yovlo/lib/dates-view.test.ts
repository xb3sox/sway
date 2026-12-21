import { describe, expect, it } from "vitest";

import { DATE_TONE, dateLabel, dayDiff, datesView } from "./dates-view";

import type { Conversation } from "./storage";

const HOUR = 3_600_000;
// Local noon keeps every case away from midnight edges unless it tests them.
const NOW = new Date(2031, 4, 10, 12, 0, 0).getTime();

const make = (id: string, date: Conversation["date"]): Conversation => ({
  matchId: id,
  name: `Test ${id}`,
  messages: [],
  updatedAt: NOW,
  date,
});

const at = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

describe("datesView", () => {
  it("features the earliest confirmed future date with a readable time", () => {
    const later = make("later", {
      stage: "confirmed",
      at: 1,
      when: at(48 * HOUR),
    });
    const sooner = make("sooner", {
      stage: "confirmed",
      at: 2,
      when: at(5 * HOUR),
    });
    const view = datesView([later, sooner], NOW);
    expect(view.featured?.matchId).toBe("sooner");
    expect(view.confirmed.map((c) => c.matchId)).toEqual(["later"]);
    expect(view.needsStep).toEqual([]);
    expect(view.featuredDays).toBe(0);
  });

  it("lists an unreadable day apart, after every scheduled date", () => {
    const vague = make("vague", {
      stage: "confirmed",
      at: 1,
      when: "Sat 7 pm",
    });
    const first = make("first", {
      stage: "confirmed",
      at: 2,
      when: at(5 * HOUR),
    });
    const second = make("second", {
      stage: "confirmed",
      at: 3,
      when: at(30 * HOUR),
    });
    const view = datesView([vague, second, first], NOW);
    expect(view.featured?.matchId).toBe("first");
    expect(view.confirmed.map((c) => c.matchId)).toEqual(["second"]);
    expect(view.needsStep).toEqual([]);
    expect(view.undated.map((c) => c.matchId)).toEqual(["vague"]);
  });

  it("sends a proposed date to needs a step, even with a readable time", () => {
    const proposed = make("proposed", {
      stage: "proposed",
      at: 1,
      when: at(2 * HOUR),
    });
    const view = datesView([proposed], NOW);
    expect(view.featured).toBeNull();
    expect(view.needsStep.map((c) => c.matchId)).toEqual(["proposed"]);
  });

  it("features nothing when no date qualifies", () => {
    const view = datesView([], NOW);
    expect(view).toEqual({
      featured: null,
      needsStep: [],
      confirmed: [],
      undated: [],
      featuredDays: 0,
    });
  });

  it("never features a past date", () => {
    const gone = make("gone", {
      stage: "confirmed",
      at: 1,
      when: at(-3 * 24 * HOUR),
    });
    const view = datesView([gone], NOW);
    expect(view.featured).toBeNull();
    expect(view.confirmed).toEqual([]);
    expect(view.needsStep).toEqual([]);
  });
});

describe("dayDiff", () => {
  it("counts calendar days across midnight, not hours", () => {
    const late = new Date(2031, 4, 10, 23, 0).getTime();
    const early = new Date(2031, 4, 11, 1, 0).getTime();
    expect(dayDiff(early, late)).toBe(1);
  });

  it("is zero within the same day", () => {
    const morning = new Date(2031, 4, 10, 6, 0).getTime();
    const night = new Date(2031, 4, 10, 23, 30).getTime();
    expect(dayDiff(night, morning)).toBe(0);
  });

  it("counts several days", () => {
    const later = new Date(2031, 4, 13, 9, 0).getTime();
    expect(dayDiff(later, NOW)).toBe(3);
  });
});

describe("dateLabel", () => {
  it("never says Confirmed without a readable day", () => {
    expect(dateLabel({ stage: "confirmed", when: "Sat 7 pm?" })).toBe("agreed");
    expect(dateLabel({ stage: "confirmed" })).toBe("agreed");
  });

  it("says Confirmed with a day and Pending before a yes", () => {
    expect(dateLabel({ stage: "confirmed", when: at(HOUR) })).toBe("confirmed");
    expect(dateLabel({ stage: "proposed", when: at(HOUR) })).toBe("proposed");
    expect(dateLabel({ stage: "proposed" })).toBe("proposed");
  });

  it("gives each label its pill tone", () => {
    expect(DATE_TONE.confirmed).toBe("success");
    expect(DATE_TONE.agreed).toBe("primary");
    expect(DATE_TONE.proposed).toBe("muted");
  });
});
