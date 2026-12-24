/**
 * Fake / scam account checks for auto-swipe: quick signs from the opened
 * card first, the AI only when those are borderline. Tinder's photo
 * verification is trusted. Never judges looks, body, age or ethnicity.
 */

import { chat } from "./llm";
import { cardTraits } from "./taste";

import type { CardSignals } from "./tinder";

export type FakeSign = "onePhoto" | "empty" | "handle" | "offApp" | "promo";

const WEIGHT: Record<FakeSign, number> = {
  onePhoto: 2,
  empty: 1,
  handle: 1,
  offApp: 2,
  promo: 3,
};

/** Pushes to another app in the profile itself ("ig: …", "snap @…"). */
const OFF_APP =
  /\b(ig|insta(gram)?|snap(chat)?|sc|telegram|tg|whats ?app|wa|kik|line)\b\s*[:@-]|\blink in (my )?bio\b|\b(dm|text|add) me on\b|سناب|انستا|تيليجرام|واتس/i;
/** Selling or paid "dating". */
const PROMO =
  /\b(only ?fans|fansly|subscribe|promo code|sugar ?(daddy|baby|mommy)|allowance|escort|cash ?app|venmo|paypal|crypto|forex|invest(ment|or)?)\b|مساعدة مالية|اشتراك/i;

/** Quick signs of a fake account on an opened card (none when verified). */
export const fakeSigns = (text: string, signals: CardSignals): FakeSign[] => {
  if (signals.verified) return [];
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const name = (lines[0] ?? "").replace(/\s*\d{2}$/, "");
  const hasBio = [
    "About me",
    "People would describe me as…",
    "Message me if you also love…",
    "Life’s too short to…",
  ].some((h) => lines.includes(h));

  const signs: FakeSign[] = [];
  if (signals.photos === 1) signs.push("onePhoto");
  if (!hasBio && cardTraits(text).length === 0) signs.push("empty");
  if (/[@_]|\d{3,}/.test(name)) signs.push("handle");
  if (OFF_APP.test(text)) signs.push("offApp");
  if (PROMO.test(text)) signs.push("promo");
  return signs;
};

/** fake = skip · unsure = ask the AI · ok = carry on. */
export const fakeVerdict = (signs: FakeSign[]) => {
  const score = signs.reduce((sum, s) => sum + WEIGHT[s], 0);
  return score >= 3 ? "fake" : score === 2 ? "unsure" : "ok";
};

const SYSTEM = [
  "You check dating profiles for signs of a fake or scam account: pushing to other apps, selling or promoting something, money, bot-like or copy-paste text, pretending to be a celebrity or brand.",
  "Never judge looks, body, age, race, religion or how attractive someone is.",
  'Answer only JSON: {"fake": true or false, "why": "a few words"}. Say true only when the signs are clear.',
].join("\n");

/** The AI's read of a borderline card: true / false, or null if it can't tell. */
export const aiLooksFake = async (text: string): Promise<boolean | null> => {
  const profile = text
    .split("\n")
    .filter(
      (l) =>
        !/^(NOPE|LIKE|SUPER LIKE|Back|Hide|Block .*|Report .*)$/.test(l.trim()),
    )
    .join("\n")
    .slice(0, 1500);
  try {
    const answer = await Promise.race([
      chat({
        system: SYSTEM,
        prompt: `Profile:\n${profile}`,
        temperature: 0,
        json: true,
        auto: true,
      }),
      new Promise<string>((resolve) => setTimeout(() => resolve(""), 25_000)),
    ]);
    const parsed: unknown = JSON.parse(
      answer.match(/\{[\s\S]*\}/)?.[0] ?? "null",
    );
    const fake = (parsed as { fake?: unknown } | null)?.fake;
    return typeof fake === "boolean" ? fake : null;
  } catch {
    return null; // no AI set up, or it failed: the quick checks stand
  }
};

const OBJECT_ID = /^[0-9a-f]{24}$/;

/**
 * When a match's Tinder account was made (ms), read from the match id: it
 * joins two 24-hex user ids, and an id's first 8 hex are its creation time.
 * The user's own id is the half every other match shares; with no other
 * match to compare, it can't tell (null).
 */
export const accountCreated = (
  matchId: string,
  allIds: string[],
): number | null => {
  const halves = [matchId.slice(0, 24), matchId.slice(24)];
  if (matchId.length !== 48 || !halves.every((h) => OBJECT_ID.test(h)))
    return null;
  const others = allIds.filter((id) => id !== matchId && id.length === 48);
  const own = others.length
    ? halves.find((h) => others.every((o) => o.includes(h)))
    : undefined;
  const theirs = halves.find((h) => h !== own);
  return own && theirs ? Number.parseInt(theirs.slice(0, 8), 16) * 1000 : null;
};

/** Under two weeks old: often a fake or a scammer's fresh account. */
export const NEW_ACCOUNT_DAYS = 14;

/** Whole days since an account was made. */
export const ageInDays = (created: number, now = Date.now()) =>
  Math.floor((now - created) / 86_400_000);
