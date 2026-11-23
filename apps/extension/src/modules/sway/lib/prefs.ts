/**
 * Who the user wants to meet: Tinder's own discovery settings (imported,
 * read-only) plus SWAY's extra picks, checked against a card's own words.
 * Lifestyle and intent only: never looks, body, race or ethnicity.
 */

import type { Settings } from "./storage";

/** Tinder's discovery settings, read from /app/settings. */
export interface TinderPrefs {
  ageMin: number;
  ageMax: number;
  distance: number;
  unit: "km" | "mi";
  /** "Women", "Men", "Everyone" (Tinder's own words). */
  showMe: string;
  at: number;
}

/** SWAY's extra picks. Unset / "any" = no filter. */
export interface Preferences {
  /** Narrower than Tinder's range; unset = Tinder's range. */
  ageMin?: number;
  ageMax?: number;
  /** Skip people who want something else (e.g. friends only). */
  sameGoal: boolean;
  smoking: "any" | "no";
  drinking: "any" | "light";
  kids: "any" | "wants" | "noKids";
  /** Skip empty profiles (no bio, no prompts). */
  needsBio: boolean;
  /** Only people with Tinder's photo-verified badge. */
  verifiedOnly: boolean;
  /** Only people Tinder shows as "Recently Active" (real, reachable). */
  activeOnly: boolean;
}

export const DEFAULT_PREFS: Preferences = {
  sameGoal: false,
  smoking: "any",
  drinking: "any",
  kids: "any",
  needsBio: false,
  verifiedOnly: false,
  activeOnly: false,
};

/** What an opened Tinder card says about the person (English UI). */
export interface CardInfo {
  age?: number;
  lookingFor?: string;
  smoking?: string;
  drinking?: string;
  familyPlans?: string;
  hasBio: boolean;
  /** Tinder shows "Recently Active" on the card. */
  active?: boolean;
  /** Photo-verified badge (read from the page, not the text). */
  verified?: boolean;
}

/** Headings that end a card section. */
const HEADINGS = new Set([
  "Looking for",
  "About me",
  "Essentials",
  "Basics",
  "Lifestyle",
  "Interests",
  "My anthem",
  "My top artists",
  "Going Out",
  "People would describe me as…",
  "Message me if you also love…",
  "Life’s too short to…",
]);

/** Parses an opened card (main.innerText on /app/recs/profile). */
export const parseCard = (text: string): CardInfo => {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  // First line is name + age ("Sara30" or "Sara 30"); a collapsed card splits them.
  const age = Number(
    (lines[0] ?? "").match(/(\d{2})$/)?.[1] ??
      (/^\d{2}$/.test(lines[1] ?? "") ? lines[1] : ""),
  );
  /** The value line right after a label, e.g. "Smoking" → "Non-smoker". */
  const after = (label: string) => {
    const i = lines.indexOf(label);
    const value = i < 0 ? undefined : lines[i + 1];
    return value && !HEADINGS.has(value) ? value : undefined;
  };
  const lookingFor = (() => {
    const i = lines.indexOf("Looking for");
    // An emoji line sits between the heading and the words.
    return i < 0
      ? undefined
      : lines.slice(i + 1, i + 3).find((l) => /\p{L}{3}/u.test(l));
  })();

  return {
    age: age >= 18 && age <= 99 ? age : undefined,
    lookingFor,
    smoking: after("Smoking"),
    drinking: after("Drinking"),
    familyPlans: after("Family Plans"),
    active: lines.some((l) => /^recently active$/i.test(l)),
    hasBio: [
      "About me",
      "People would describe me as…",
      "Message me if you also love…",
      "Life’s too short to…",
    ].some((h) => lines.includes(h)),
  };
};

/** Tinder's "Looking for" values that clash with the user's goal. */
const CLASH: Record<Settings["intent"], RegExp | null> = {
  serious: /short-term fun|new friends/i,
  casual: /^long-term partner$|new friends/i,
  open: /new friends/i,
};

/**
 * Why this card doesn't fit the user's picks, or null when it fits.
 * Unknown on the card = fits: missing info is never a reason to pass.
 */
export const misfit = (
  card: CardInfo,
  prefs: Preferences,
  intent: Settings["intent"],
): string | null => {
  if (card.age && prefs.ageMin && card.age < prefs.ageMin) return "age";
  if (card.age && prefs.ageMax && card.age > prefs.ageMax) return "age";
  if (prefs.sameGoal && card.lookingFor && CLASH[intent]?.test(card.lookingFor))
    return "goal";
  if (
    prefs.smoking === "no" &&
    card.smoking &&
    !/non-smoker|trying to quit/i.test(card.smoking)
  )
    return "smoking";
  if (
    prefs.drinking === "light" &&
    card.drinking &&
    /weekends|most nights|socially/i.test(card.drinking)
  )
    return "drinking";
  if (card.familyPlans) {
    const noMore = /don.t want/i.test(card.familyPlans);
    const wants = /want/i.test(card.familyPlans) && !noMore;
    if (prefs.kids === "wants" && noMore) return "kids";
    if (prefs.kids === "noKids" && wants) return "kids";
  }
  if (prefs.needsBio && !card.hasBio) return "bio";
  // Opt-in picks: here a missing badge or line is the reason.
  if (prefs.verifiedOnly && card.verified === false) return "unverified";
  if (prefs.activeOnly && !card.active) return "inactive";
  return null;
};

const valueOf = (el?: Element) => Number(el?.getAttribute("aria-valuenow"));

/** Reads Tinder's discovery settings (sliders + "Looking for"), nothing else. */
export const readTinderPrefs = (doc: Document): TinderPrefs | null => {
  const slider = (label: RegExp) =>
    [...doc.querySelectorAll('[role="slider"]')].find((s) =>
      label.test(s.getAttribute("aria-label") ?? ""),
    );
  const distance = slider(/^Maximum distance/i);
  const ageMin = valueOf(slider(/^Minimum age/i));
  const ageMax = valueOf(slider(/^Maximum age/i));
  if (!distance || !ageMin || !ageMax) return null;

  // "Looking for" under DISCOVERY SETTINGS: the line after the label.
  const lines = (doc.querySelector("aside")?.innerText ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const start = lines.findIndex((l) => /^DISCOVERY SETTINGS$/i.test(l));
  const rest = start < 0 ? [] : lines.slice(start);
  const showMe = rest[rest.indexOf("Looking for") + 1] ?? "";

  return {
    ageMin,
    ageMax,
    distance: valueOf(distance),
    unit: /miles/i.test(distance.getAttribute("aria-label") ?? "")
      ? "mi"
      : "km",
    showMe: rest.includes("Looking for") ? showMe : "",
    at: Date.now(),
  };
};

export const isTinderSettingsPage = (url: string) =>
  new URL(url).pathname === "/app/settings";
