import { describe, expect, it } from "vitest";

import { decideSwipe } from "./engine";
import { fakeSigns, fakeVerdict } from "./fake";
import { hubNameOf, suggestHubs } from "./hubs";
import { DEFAULT_PREFS } from "./prefs";

/** Opened-card texts (shape from live recon, 2026-11; made-up people). */
const REAL = [
  "Lina29",
  "Looking for",
  "💘",
  "Long-term partner",
  "About me",
  "Coffee, books and long walks",
  "Interests",
  "Hiking",
  "NOPE",
].join("\n");
const EMPTY = ["Mia24", "Essentials", "5 kilometers away", "NOPE"].join("\n");
const PROMO = [
  "Mia24",
  "About me",
  "new here, ig: mia.vip 💋 check my onlyfans",
  "NOPE",
].join("\n");

const fit = (verified: boolean, photos: number) => ({
  card: { hasBio: false },
  prefs: DEFAULT_PREFS,
  intent: "open" as const,
  signals: { verified, photos },
});

describe("fake checks", () => {
  it("a full profile is fine", () => {
    expect(fakeSigns(REAL, { verified: false, photos: 5 })).toEqual([]);
  });

  it("one photo and an empty profile is fake; one photo alone is borderline", () => {
    const signs = fakeSigns(EMPTY, { verified: false, photos: 1 });
    expect(signs).toEqual(["onePhoto", "empty"]);
    expect(fakeVerdict(signs)).toBe("fake");
    expect(fakeVerdict(["onePhoto"])).toBe("unsure");
  });

  it("selling or pushing to other apps is fake", () => {
    expect(fakeVerdict(fakeSigns(PROMO, { verified: false, photos: 4 }))).toBe(
      "fake",
    );
  });

  it("trusts Tinder's photo verification", () => {
    expect(fakeSigns(EMPTY, { verified: true, photos: 1 })).toEqual([]);
  });

  it("flags a handle as a name", () => {
    expect(
      fakeSigns("mia_vip2002\nAbout me\nhi", { verified: false, photos: 4 }),
    ).toEqual(["handle"]);
  });

  it("decideSwipe skips a fake, marks a verified like, flags borderline", () => {
    expect(decideSwipe(PROMO, [], null, fit(false, 4)).label).toBe("✗ fake");
    expect(decideSwipe(REAL, [], null, fit(true, 5)).label).toBe("♥ ✓");
    const borderline = decideSwipe(REAL, [], null, fit(false, 1));
    expect(borderline.direction).toBe("like");
    expect("unsure" in borderline && borderline.unsure).toBe(true);
  });
});

describe("explore hubs", () => {
  it("puts the goal's hub first, then themes from interests", () => {
    expect(
      suggestHubs("serious", { kids: "wants" }, ["Hiking", "Coffee", "art"]),
    ).toEqual([
      "Long-term partner",
      "Wants Kids",
      "Coffee Date",
      "Nature Lovers",
    ]);
  });

  it("doesn't read 'party' as art or 'space' as spa", () => {
    expect(suggestHubs("casual", { kids: "any" }, ["party", "space"])).toEqual([
      "Short-term fun",
    ]);
  });

  it("reads the hub's name on its page", () => {
    expect(hubNameOf("Back to Explore\nLong-term partner\nNataree\n41")).toBe(
      "Long-term partner",
    );
  });
});
