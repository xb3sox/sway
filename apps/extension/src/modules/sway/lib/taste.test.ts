import { describe, expect, it } from "vitest";

import { decideSwipe } from "./engine";
import { DEFAULT_PREFS } from "./prefs";
import {
  EMPTY_TASTE,
  TASTE_READY,
  cardTraits,
  forget,
  leanings,
  learnSwipe,
  tasteFit,
  withChats,
} from "./taste";

import type { Conversation } from "./storage";
import type { Taste } from "./taste";

/** An opened Tinder card's text (shape from live recon, 2026-11; made-up person). */
const card = (interest: string, drinking: string) =>
  [
    "Lina29",
    "Looking for",
    "💘",
    "Long-term partner",
    "Lifestyle",
    "Drinking",
    drinking,
    "Workout",
    "Often",
    "Interests",
    interest,
    "Coffee",
    "Block Lina",
    "NOPE",
  ].join("\n");

/** The user likes hikers and skips party people, by hand. */
const trained = (): Taste => {
  let taste = EMPTY_TASTE;
  for (let i = 0; i < 20; i++)
    taste = learnSwipe(taste, cardTraits(card("Hiking", "Sober")), "like");
  for (let i = 0; i < 20; i++)
    taste = learnSwipe(
      taste,
      cardTraits(card("Clubbing", "Most Nights")),
      "pass",
    );
  return taste;
};

describe("cardTraits", () => {
  it("reads goal, lifestyle and interests, never looks", () => {
    expect(cardTraits(card("Hiking", "Sober"))).toEqual([
      "lookingFor:long-term partner",
      "drinking:sober",
      "workout:often",
      "interest:hiking",
      "interest:coffee",
    ]);
  });

  it("finds nothing on a closed card", () => {
    expect(cardTraits("Lina\n29\nOpen Profile\n3 kilometers away")).toEqual([]);
  });
});

describe("taste", () => {
  it("learns what the user likes and skips", () => {
    const lean = new Map(leanings(trained()));
    expect(lean.get("interest:hiking")).toBeGreaterThan(1);
    expect(lean.get("interest:clubbing")).toBeLessThan(-1);
    // Shared by both: says nothing.
    expect(Math.abs(lean.get("interest:coffee") ?? 9)).toBeLessThan(0.3);
  });

  it("a Super Like counts more than a like", () => {
    const one = learnSwipe(EMPTY_TASTE, ["interest:art"], "like");
    const sup = learnSwipe(EMPTY_TASTE, ["interest:art"], "superLike");
    expect(sup.counts["interest:art"]!.like).toBeGreaterThan(
      one.counts["interest:art"]!.like,
    );
  });

  it("forgets a trait for good", () => {
    const taste = forget(trained(), "interest:hiking");
    expect(taste.counts["interest:hiking"]).toBeUndefined();
    const again = learnSwipe(taste, ["interest:hiking"], "like");
    expect(again.counts["interest:hiking"]).toBeUndefined();
  });

  it("counts interests from a confirmed date", () => {
    const date = {
      matchId: "m",
      name: "N",
      messages: [],
      updatedAt: 0,
      date: { stage: "confirmed", at: 0 },
      insight: {
        summary: "",
        interests: ["Pottery"],
        vibe: "",
        dateIdeas: [],
        redFlags: [],
        at: 0,
      },
    } satisfies Conversation;
    expect(withChats(EMPTY_TASTE, [date]).counts["interest:pottery"]).toEqual({
      like: 3,
      pass: 0,
    });
  });

  it("scores a card by the user's type", () => {
    const taste = trained();
    expect(
      tasteFit(cardTraits(card("Hiking", "Sober")), taste).score,
    ).toBeGreaterThan(0.5);
    expect(
      tasteFit(cardTraits(card("Clubbing", "Most Nights")), taste).score,
    ).toBeLessThan(-0.7);
  });
});

/** The picks around a taste (no other picks set). */
const fit = (taste: Taste) => ({
  card: {
    hasBio: false,
  },
  prefs: DEFAULT_PREFS,
  intent: "open" as const,
  taste,
});

describe("decideSwipe with taste", () => {
  it("skips a clear mismatch and says why it liked a fit", () => {
    const taste = trained();
    expect(taste.swipes).toBeGreaterThanOrEqual(TASTE_READY);
    expect(
      decideSwipe(card("Clubbing", "Most Nights"), [], null, fit(taste)).label,
    ).toBe("✗ taste");
    const like = decideSwipe(card("Hiking", "Sober"), [], null, fit(taste));
    expect(like.direction).toBe("like");
    expect(like.label).toContain("hiking");
  });

  it("never skips on taste before enough swipes", () => {
    let taste = EMPTY_TASTE;
    for (let i = 0; i < 5; i++)
      taste = learnSwipe(
        taste,
        cardTraits(card("Clubbing", "Most Nights")),
        "pass",
      );
    expect(
      decideSwipe(card("Clubbing", "Most Nights"), [], null, fit(taste))
        .direction,
    ).toBe("like");
  });
});
