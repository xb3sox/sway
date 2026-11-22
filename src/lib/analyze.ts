import type { Conversation, Triage, TriageCategory } from "./storage";

/**
 * Deterministic analysis — free, instant, offline. Scam detection and
 * thread triage never need an AI call; AI is reserved for understanding
 * people and drafting.
 *
 * Detection runs on the LAST INBOUND message only: numbers exchanged later
 * in a legit conversation are not a scam signal. Patterns cover English
 * and Arabic.
 */

const SCAM_PATTERNS: Array<{ marker: string; re: RegExp }> = [
  // 8+ digits with at most one separator between them (dates are stripped first).
  { marker: "phone number", re: /(?:\+?\d[\s().-]?){7,}\d/ },
  { marker: "snapchat push", re: /\bsnap(?:chat)?\b[^.]{0,24}(@|\badd\b|\buser\b|اسمي)|@\w+\s*\bsnap/i },
  { marker: "instagram push", re: /\binsta(?:gram)?\b[^.]{0,24}(@|\badd\b|\bfollow\b|اسمي)|@\w+\s*\binsta/i },
  { marker: "telegram push", re: /\btelegram\b[^.]{0,24}(@|\badd\b|\bjoin\b|اسمي)|@\w+\s*\btelegram/i },
  { marker: "whatsapp push", re: /\bwhats\s?app\b[^.]{0,24}(@|\badd\b|\bchat\b|\bmessage\b)|كلمني[^.]{0,16}واتس|واتساب[^.]{0,24}(@|رقمي)/i },
  { marker: "crypto talk", re: /\b(?:crypto|bitcoin|usdt|binance|trading signals?)\b/i },
  { marker: "investment pitch", re: /\b(?:invest|profit|earnings?|portfolio)\b[^.]{0,40}\b(?:weekly|daily|guaranteed)\b/i },
  { marker: "external link", re: /https?:\/\/|\bbit\.ly\b/i },
];

const DATE = /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g;

/** Arabic-Indic digits → ASCII, dates removed, so one phone rule fits all. */
const normalize = (text: string) =>
  text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(DATE, " ");

/** Scam markers found in a text (the last inbound message). */
export const detectFlags = (text: string): string[] => {
  const clean = normalize(text);

  return SCAM_PATTERNS.filter((p) => p.re.test(clean)).map((p) => p.marker);
};

const DAY = 86_400_000;
/** Quiet this long after my message → revive (if they were engaged). */
const STALE_AFTER = 3 * DAY;
/** Quiet this long and they never engaged → dead. */
const DEAD_AFTER = 10 * DAY;

/**
 * Classifies a conversation into the one next action. Scam flags always
 * win — a flagged thread is never worth replying to. New matches need an
 * opener, so they count as needs_reply.
 */
export const triageConversation = (
  conversation: Pick<Conversation, "name" | "messages">,
  flags: string[],
  now = Date.now(),
): Triage => {
  const at = now;
  const { messages, name } = conversation;
  const last = messages.at(-1);

  if (flags.length > 0) {
    return { at, category: "flagged", reason: flags.join(", ") };
  }

  if (!last) {
    return { at, category: "needs_reply", reason: "New match — open with something" };
  }

  const sent = last.sentAt ? Date.parse(last.sentAt) : Number.NaN;
  // Unknown age counts as fresh: never call a thread stale on a guess.
  const age = Number.isNaN(sent) ? 0 : Math.max(0, now - sent);
  const days = Math.round(age / DAY);

  if (last.role === "them") {
    return {
      at,
      category: "needs_reply",
      reason: `${name} replied ${days >= 1 ? `${days}d ago` : "recently"} — your turn`,
    };
  }

  const engaged = messages.filter((m) => m.role === "them").length >= 2;

  if (age >= STALE_AFTER && engaged) {
    return { at, category: "stale", reason: `Quiet ${days} days — worth a revival` };
  }

  if (age >= DEAD_AFTER) {
    return { at, category: "dead", reason: "Went nowhere" };
  }

  return { at, category: "awaiting", reason: `Waiting on ${name}` };
};

export const TRIAGE_ORDER: TriageCategory[] = [
  "needs_reply",
  "stale",
  "awaiting",
  "dead",
  "flagged",
];

/** Recomputes flags (on the last inbound message) + triage. */
export const withTriage = (
  conversation: Omit<Conversation, "triage" | "flags">,
  now = Date.now(),
): Conversation => {
  const lastInbound = conversation.messages.findLast((m) => m.role === "them");
  const flags = detectFlags(lastInbound?.content ?? "");

  return {
    ...conversation,
    triage: triageConversation(conversation, flags, now),
    flags: flags.length > 0 ? flags : undefined,
  };
};
