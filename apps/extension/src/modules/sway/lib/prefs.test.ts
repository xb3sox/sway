import { describe, expect, it } from "vitest";

import { decideSwipe } from "./engine";
import { DEFAULT_PREFS, misfit, parseCard } from "./prefs";
import { cardIdentity } from "./tinder";

/** An opened Tinder card's text (shape from live recon, 2026-11; made-up person). */
const CARD = [
  "Lina29",
  "Back",
  "Looking for",
  "💘",
  "Long-term partner",
  "Essentials",
  "3 kilometers away",
  "Basics",
  "Family Plans",
  "I don’t want children",
  "Lifestyle",
  "Drinking",
  "Socially on weekends",
  "Smoking",
  "Non-smoker",
  "Interests",
  "Coffee",
  "NOPE",
  "LIKE",
].join("\n");

describe("parseCard", () => {
  it("reads age, goal and lifestyle from an opened card", () => {
    expect(parseCard(CARD)).toEqual({
      age: 29,
      lookingFor: "Long-term partner",
      smoking: "Non-smoker",
      drinking: "Socially on weekends",
      familyPlans: "I don’t want children",
      hasBio: false,
      active: false,
    });
  });

  it("reads the age of a collapsed card", () => {
    // Status lines come first on live cards (2026-11): skip past them.
    expect(parseCard("Recently Active\nLina\n29\nOpen Profile").age).toBe(29);
    expect(parseCard("Lina\n29\nOpen Profile").age).toBe(29);
  });

  it("notices a bio or prompts", () => {
    expect(parseCard("Lina29\nAbout me\nHiking and books").hasBio).toBe(true);
  });
});

describe("misfit", () => {
  const card = parseCard(CARD);

  it("fits when nothing is picked", () => {
    expect(misfit(card, DEFAULT_PREFS, "open")).toBeNull();
  });

  it("checks age, goal, drinking, kids and bio", () => {
    expect(misfit(card, { ...DEFAULT_PREFS, ageMax: 28 }, "open")).toBe("age");
    expect(misfit(card, { ...DEFAULT_PREFS, ageMin: 30 }, "open")).toBe("age");
    expect(misfit(card, { ...DEFAULT_PREFS, sameGoal: true }, "casual")).toBe(
      "goal",
    );
    expect(
      misfit(card, { ...DEFAULT_PREFS, sameGoal: true }, "serious"),
    ).toBeNull();
    expect(misfit(card, { ...DEFAULT_PREFS, drinking: "light" }, "open")).toBe(
      "drinking",
    );
    expect(misfit(card, { ...DEFAULT_PREFS, kids: "wants" }, "open")).toBe(
      "kids",
    );
    expect(
      misfit(card, { ...DEFAULT_PREFS, kids: "noKids" }, "open"),
    ).toBeNull();
    expect(
      misfit(card, { ...DEFAULT_PREFS, smoking: "no" }, "open"),
    ).toBeNull();
    expect(misfit(card, { ...DEFAULT_PREFS, needsBio: true }, "open")).toBe(
      "bio",
    );
  });

  it("never passes on missing info", () => {
    const empty = parseCard("Lina\nOpen Profile");
    const strict = {
      ...DEFAULT_PREFS,
      ageMin: 30,
      sameGoal: true,
      smoking: "no" as const,
      drinking: "light" as const,
      kids: "wants" as const,
    };
    expect(misfit(empty, strict, "serious")).toBeNull();
  });
});

describe("decideSwipe with picks", () => {
  it("passes a card that misses a pick, labelled", () => {
    const decision = decideSwipe(CARD, [], null, {
      card: parseCard(CARD),
      prefs: { ...DEFAULT_PREFS, kids: "wants" },
      intent: "serious",
    });
    expect(decision.direction).toBe("pass");
    expect(decision.label).toBe("✗ kids");
  });
});

describe("cardIdentity", () => {
  it("finds name and age under status lines", () => {
    expect(cardIdentity("Recently Active\nLady Soo\n30\nOpen Profile")).toEqual(
      { name: "Lady Soo", age: 30 },
    );
    expect(cardIdentity("Sara26\nAbout me")).toEqual({ name: "Sara", age: 26 });
    expect(cardIdentity("Recently Active\nVee\n48\nLives in Riyadh")).toEqual({
      name: "Vee",
      age: 48,
    });
  });

  it("returns nothing when no age is shown", () => {
    expect(cardIdentity("Open Profile\n5 kilometers away")).toEqual({});
  });
});
