/**
 * The user's taste, learned from what they really do: their own swipes on
 * Tinder (a Super Like counts most) and the chats that went somewhere.
 * Traits are what a card says in words: interests, goal, lifestyle.
 * Never looks, body, race or ethnicity: photos are not read.
 */

import type { Conversation } from "./storage";

/** "interest:coffee", "lookingFor:long-term partner", "workout:often"… */
export type Trait = string;

export interface TraitCount {
  like: number;
  pass: number;
}

export interface Taste {
  counts: Record<Trait, TraitCount>;
  /** The user's own swipes so far (auto-swipes never count). */
  swipes: number;
  likes: number;
  /** Traits the user told YOVLO to forget: never learned again. */
  hidden: Trait[];
}

export const EMPTY_TASTE: Taste = {
  counts: {},
  swipes: 0,
  likes: 0,
  hidden: [],
};

/** Card labels whose value line is a trait (Tinder's English UI). */
const LABELS: Record<string, string> = {
  Workout: "workout",
  Pets: "pets",
  Drinking: "drinking",
  Smoking: "smoking",
  "Social Media": "socialMedia",
  "Dietary Preference": "diet",
  "Sleeping Habits": "sleep",
  Education: "education",
  "Family Plans": "familyPlans",
  "Communication Style": "communication",
  "Love Style": "loveStyle",
};

/** Lines that end the Interests list. */
const STOP =
  /^(About me|Essentials|Basics|Lifestyle|Looking for|My anthem|My top artists|Going Out|NOPE|LIKE|SUPER LIKE|Hide|Back|View all.*|Block .*|Report .*)$/;

/** The traits a card's text shows (opened card: many; closed card: few). */
export const cardTraits = (text: string): Trait[] => {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const traits: Trait[] = [];

  const looking = lines.indexOf("Looking for");
  const goal =
    looking < 0
      ? undefined
      : lines.slice(looking + 1, looking + 3).find((l) => /\p{L}{3}/u.test(l));
  if (goal) traits.push(`lookingFor:${goal.toLowerCase()}`);

  lines.forEach((line, i) => {
    const kind = LABELS[line];
    const value = lines[i + 1];
    if (kind && value && !LABELS[value] && !STOP.test(value))
      traits.push(`${kind}:${value.toLowerCase()}`);
  });

  const interests = lines.indexOf("Interests");
  if (interests >= 0) {
    for (const line of lines.slice(interests + 1, interests + 13)) {
      if (STOP.test(line) || LABELS[line]) break;
      traits.push(`interest:${line.toLowerCase()}`);
    }
  }
  return [...new Set(traits)];
};

export type Signal = "like" | "superLike" | "pass";

/** How much one signal moves a trait. */
const WEIGHT: Record<Signal, number> = { like: 1, superLike: 3, pass: 1 };
/** Most traits kept; the least-seen go first. */
const MAX_TRAITS = 400;

/** Adds one of the user's own swipes. */
export const learnSwipe = (
  taste: Taste,
  traits: Trait[],
  signal: Signal,
): Taste => {
  const liked = signal !== "pass";
  const counts = { ...taste.counts };
  for (const trait of traits) {
    if (taste.hidden.includes(trait)) continue;
    const c = counts[trait] ?? { like: 0, pass: 0 };
    counts[trait] = liked
      ? { ...c, like: c.like + WEIGHT[signal] }
      : { ...c, pass: c.pass + WEIGHT[signal] };
  }
  const kept = Object.entries(counts)
    .sort(([, a], [, b]) => b.like + b.pass - (a.like + a.pass))
    .slice(0, MAX_TRAITS);
  return {
    ...taste,
    counts: Object.fromEntries(kept),
    swipes: taste.swipes + 1,
    likes: taste.likes + (liked ? 1 : 0),
  };
};

/**
 * Chats that went somewhere say more than swipes: interests from the
 * memory notes of a confirmed date count 3×, a long chat 1×.
 */
export const withChats = (taste: Taste, conversations: Conversation[]) => {
  const counts = { ...taste.counts };
  for (const c of conversations) {
    const weight =
      c.date?.stage === "confirmed" ? 3 : c.messages.length >= 20 ? 1 : 0;
    if (!weight || !c.insight) continue;
    for (const interest of c.insight.interests.slice(0, 6)) {
      const trait = `interest:${interest.trim().toLowerCase()}`;
      if (taste.hidden.includes(trait)) continue;
      const n = counts[trait] ?? { like: 0, pass: 0 };
      counts[trait] = { ...n, like: n.like + weight };
    }
  }
  return { ...taste, counts };
};

/** Seen this often before a trait counts (fewer is noise). */
const MIN_SEEN = 3;

const logit = (p: number) => Math.log(p / (1 - p));

/**
 * How much each trait leans the user to like (+) or skip (−), against
 * their usual like rate. Smoothed, so a few swipes never decide much.
 */
export const leanings = (taste: Taste): Array<[Trait, number]> => {
  const base = (taste.likes + 1) / (taste.swipes + 2);
  return Object.entries(taste.counts)
    .filter(
      ([trait, c]) =>
        c.like + c.pass >= MIN_SEEN && !taste.hidden.includes(trait),
    )
    .map(([trait, c]): [Trait, number] => [
      trait,
      logit((c.like + 1) / (c.like + c.pass + 2)) - logit(base),
    ])
    .sort(([, a], [, b]) => b - a);
};

/** Own swipes needed before taste may skip anyone. */
export const TASTE_READY = 30;

/**
 * How well a card fits the user's taste: the mean leaning of its known
 * traits (0 = no idea), plus the traits that fit best, for the label.
 */
export const tasteFit = (traits: Trait[], taste: Taste) => {
  const lean = new Map(leanings(taste));
  const known = traits
    .map((t): [Trait, number] => [t, lean.get(t) ?? 0])
    .filter(([t]) => lean.has(t));
  const score = known.length
    ? known.reduce((sum, [, v]) => sum + v, 0) / known.length
    : 0;
  const best = known
    .filter(([, v]) => v > 0.4)
    .sort(([, a], [, b]) => b - a)
    .map(([t]) => traitValue(t));
  return { score, known: known.length, best };
};

/** "interest:coffee" → "coffee". */
export const traitValue = (trait: Trait) => trait.slice(trait.indexOf(":") + 1);
/** "interest:coffee" → "interest". */
export const traitKind = (trait: Trait) => trait.slice(0, trait.indexOf(":"));

/** Forgets a trait for good (the user removed it from their taste). */
export const forget = (taste: Taste, trait: Trait): Taste => {
  const { [trait]: _gone, ...counts } = taste.counts;
  return {
    ...taste,
    counts,
    hidden: [...new Set([...taste.hidden, trait])],
  };
};
