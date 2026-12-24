import { askStats } from "./ask";
import { learnOpeners, learnStyle } from "./learn";

import type { AskWay } from "./ask";
import type { Conversation, Message } from "./storage";

/**
 * What the user does well and what holds them back, read from their own
 * synced chats (derived, never stored, no AI). Every note needs enough
 * data to be fair, and each one comes with what to do about it.
 */
export type CoachCode =
  | "openers"
  | "curious"
  | "quick"
  | "deep"
  | "closer"
  | "bestWay"
  | "openersWeak"
  | "longer"
  | "doubleText"
  | "askMore"
  | "slow"
  | "askSooner";

export interface CoachNote {
  code: CoachCode;
  good: boolean;
  /** Numbers for the sentence ("62%", "3h"). */
  /** `count` picks the plural form. */
  values?: Record<string, string | number> & { count?: number };
  /** The ask way that works best ("bestWay"). */
  way?: AskWay;
}

const HOUR = 3_600_000;
const time = (m?: Message) => (m?.sentAt ? Date.parse(m.sentAt) : Number.NaN);
const wordsIn = (text: string) =>
  text.trim().split(/\s+/).filter(Boolean).length;
const median = (list: number[]) => {
  const sorted = list.toSorted((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)]! : Number.NaN;
};
const pct = (x: number) => `${Math.round(x * 100)}%`;
const hours = (ms: number) =>
  ms < HOUR
    ? `${Math.max(1, Math.round(ms / 60_000))}m`
    : `${Math.round(ms / HOUR)}h`;

/** How long the user takes to answer the match, per reply (known times only). */
const replyGaps = (conversations: Conversation[]) =>
  conversations.flatMap((c) =>
    c.messages.flatMap((m, i) => {
      const before = c.messages[i - 1];
      const gap = time(m) - time(before);
      return m.role === "me" && before?.role === "them" && gap >= 0
        ? [gap]
        : [];
    }),
  );

export const coach = (conversations: Conversation[]): CoachNote[] => {
  const notes: CoachNote[] = [];
  const talked = conversations.filter((c) =>
    c.messages.some((m) => m.role === "them"),
  );

  // Openers: does the first message get an answer?
  const openers = learnOpeners(conversations);
  if (openers.sent >= 5) {
    const rate = openers.replied / openers.sent;
    if (rate >= 0.5)
      notes.push({ code: "openers", good: true, values: { rate: pct(rate) } });
    else if (rate < 0.25)
      notes.push({
        code: "openersWeak",
        good: false,
        values: { rate: pct(rate) },
      });
  }

  // Questions keep a chat alive.
  const style = learnStyle(conversations);
  if (style && style.sample >= 15) {
    if (style.questionShare >= 0.4) notes.push({ code: "curious", good: true });
    else if (style.questionShare < 0.15)
      notes.push({
        code: "askMore",
        good: false,
        values: { rate: pct(style.questionShare) },
      });
  }

  // Writing much more than the match does reads as trying too hard.
  const mine = talked.flatMap((c) =>
    c.messages.filter((m) => m.role === "me").map((m) => wordsIn(m.content)),
  );
  const theirs = talked.flatMap((c) =>
    c.messages.filter((m) => m.role === "them").map((m) => wordsIn(m.content)),
  );
  if (mine.length >= 10 && theirs.length >= 10) {
    const ratio =
      mine.reduce((a, b) => a + b, 0) /
      mine.length /
      Math.max(1, theirs.reduce((a, b) => a + b, 0) / theirs.length);
    if (ratio > 2)
      notes.push({
        code: "longer",
        good: false,
        values: { times: ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1) },
      });
  }

  // Chats where the user sent 2+ in a row and the match never answered.
  const ended = conversations.filter((c) => c.messages.length >= 3);
  if (ended.length >= 4) {
    const doubled = ended.filter((c) => {
      const tail = c.messages.slice(-2);
      return tail.length === 2 && tail.every((m) => m.role === "me");
    }).length;
    if (doubled / ended.length > 0.3)
      notes.push({
        code: "doubleText",
        good: false,
        values: { count: doubled },
      });
  }

  // Reply speed, from the user's side.
  const gaps = replyGaps(conversations);
  if (gaps.length >= 8) {
    const typical = median(gaps);
    if (typical <= HOUR)
      notes.push({
        code: "quick",
        good: true,
        values: { time: hours(typical) },
      });
    else if (typical >= 12 * HOUR)
      notes.push({
        code: "slow",
        good: false,
        values: { time: hours(typical) },
      });
  }

  // Long chats: the user can keep a conversation going.
  if (talked.length >= 4) {
    const long = talked.filter((c) => c.messages.length >= 20).length;
    if (long / talked.length >= 0.4)
      notes.push({ code: "deep", good: true, values: { count: long } });
  }

  // Taking it further: asks that land, and warm chats never taken further.
  const stats = askStats(conversations);
  const asked = Object.values(stats).reduce((n, s) => n + s.asked, 0);
  const yes = Object.values(stats).reduce((n, s) => n + s.yes, 0);
  if (asked >= 3 && yes / asked >= 0.5)
    notes.push({
      code: "closer",
      good: true,
      values: { rate: pct(yes / asked) },
    });
  const best = (
    Object.entries(stats) as Array<[AskWay, { asked: number; yes: number }]>
  )
    .filter(([, s]) => s.asked >= 3)
    .toSorted(([, a], [, b]) => b.yes / b.asked - a.yes / a.asked)[0];
  if (best && best[1].yes / best[1].asked >= 0.5)
    notes.push({ code: "bestWay", good: true, way: best[0] });

  const lingering = talked.filter(
    (c) => c.messages.length >= 16 && !c.askedFor && !c.date,
  ).length;
  if (lingering >= 3)
    notes.push({
      code: "askSooner",
      good: false,
      values: { count: lingering },
    });

  return notes;
};
