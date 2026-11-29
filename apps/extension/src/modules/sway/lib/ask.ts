import { WAY_FLAG, detectFlags } from "./analyze";
import { looksConfirmed } from "./learn";

import type { Conversation } from "./storage";

/**
 * Ways to take a chat further. Some people won't meet a stranger yet but
 * happily swap Snapchat; others answer only a real plan. SWAY learns which
 * works for the user (derived from synced chats, never stored), reads hints
 * in the match's own words, and lets the user pick. Matches can be any
 * gender, so Arabic hints cover masculine, feminine and neutral forms.
 */
export const ASK_WAYS = ["date", "number", "snapchat", "instagram"] as const;
export type AskWay = (typeof ASK_WAYS)[number];

const MENTION: Array<[Exclude<AskWay, "date">, RegExp]> = [
  ["snapchat", /\b(snap(chat)?|sc)\b|سناب/i],
  ["instagram", /\b(insta(gram)?|ig)\b|انستا|إنستا/i],
  // "Call me", asked of a man or a woman: اتصلي علي, or ممكن تتصل علي.
  // Bare اتصل علي is also past tense ("he called me"), and plain "message
  // me" (راسلني) can mean right here on Tinder, so neither is a phone hint.
  [
    "number",
    /\b(whatsapp|number|call|text me)\b|رقم|واتس|(?<![ء-ي])(اتصلي|(ممكن|تقدر|تقدري) تتصل(ي)?) (بي|علي)(?![ء-ي])/i,
  ],
];

/**
 * The match would rather not meet yet ("get to know first", "not ready").
 * Arabic "not ready" follows the speaker's gender (جاهز / جاهزة,
 * مستعد / مستعدة): either form, said on its own or about meeting
 * (not "not ready for the exam").
 */
const HESITANT =
  /\b(not ready|get to know|too soon|too early|maybe later|not yet|first chat|don'?t meet)\b|مو الحين|مب الحين|بعدين|نتعرف( على بعض)? (اول|أول)|(مو|مب|مش|ماني|مني|لست) (جاهزة?|مستعدة?)(?=\s*($|[.!?،؟]|الحين|لسه|لسا|هلق|توني|[^.!?،؟\n]{0,20}(قابل|نطلع|اطلع|أطلع|لقاء|للقا|موعد|شوفك|تشوفني|نشوف بعض)))/im;

export interface WayStat {
  asked: number;
  yes: number;
}

/** It worked: they sent the contact (or said yes to the date) after the ask. */
const worked = (c: Conversation) => {
  const ask = c.askedFor!;
  if (ask.way === "date")
    return c.date?.stage === "confirmed" || looksConfirmed(c);
  const code = WAY_FLAG[ask.way];
  return c.messages.some(
    (m) =>
      m.role === "them" &&
      (!m.sentAt || Date.parse(m.sentAt) >= ask.at - 60_000) &&
      detectFlags(m.content).includes(code),
  );
};

/** How each way went across the user's chats. */
export const askStats = (conversations: Conversation[]) => {
  const stats = Object.fromEntries(
    ASK_WAYS.map((w) => [w, { asked: 0, yes: 0 }]),
  ) as Record<AskWay, WayStat>;
  for (const c of conversations) {
    if (!c.askedFor) continue;
    const s = stats[c.askedFor.way];
    s.asked += 1;
    if (worked(c)) s.yes += 1;
  }
  return stats;
};

export type WayWhy = "mentioned" | "hesitant" | "works" | "default";

/**
 * The way to suggest for this chat, and why: the match's own hint first
 * (they named an app, or don't want to meet yet), then what worked for the user
 * (smoothed rate, 3+ asks), then the user's default.
 */
export const bestWay = (
  c: Conversation,
  conversations: Conversation[],
  preferred: AskWay,
): { way: AskWay; why: WayWhy } => {
  const theirs = [
    ...c.messages.filter((m) => m.role === "them").map((m) => m.content),
    c.insight?.summary ?? "",
  ].join("\n");
  const named = MENTION.find(([, re]) => re.test(theirs));
  if (named) return { way: named[0], why: "mentioned" };
  if (HESITANT.test(theirs))
    return {
      way: preferred === "date" ? "snapchat" : preferred,
      why: "hesitant",
    };

  const stats = askStats(conversations);
  // Laplace-smoothed: the default starts a little ahead, data takes over.
  const rate = (w: AskWay) =>
    (stats[w].yes + (w === preferred ? 1.5 : 1)) / (stats[w].asked + 2);
  const best = ASK_WAYS.toSorted((a, b) => rate(b) - rate(a))[0]!;
  return best !== preferred && stats[best].asked >= 3
    ? { way: best, why: "works" }
    : { way: preferred, why: "default" };
};
