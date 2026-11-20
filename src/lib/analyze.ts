import type { Conversation, Message, Triage, TriageCategory } from "./storage";

/**
 * Deterministic analysis — free, instant, offline. Scam detection and
 * thread triage never need an AI call; AI is reserved for understanding
 * people and drafting.
 */

const SCAM_PATTERNS: Array<{ marker: string; re: RegExp }> = [
  { marker: "phone number", re: /(\+?\d[\d\s().-]{7,}\d)/ },
  { marker: "snapchat push", re: /\bsnap(?:chat)?\b.*@|@.*\bsnap(?:chat)?\b/i },
  { marker: "instagram push", re: /\binsta(?:gram)?\b.*@|@.*\binsta(?:gram)?\b/i },
  { marker: "telegram push", re: /\btelegram\b|\btg\b.*@|@.*\btg\b/i },
  { marker: "whatsapp push", re: /\bwhats\s?app\b/i },
  { marker: "crypto talk", re: /\b(?:crypto|bitcoin|usdt|binance|trading signals?)\b/i },
  { marker: "investment pitch", re: /\b(?:invest|profit|earnings?|portfolio)\b.*\b(?:weekly|daily|guaranteed)\b/i },
  { marker: "external link", re: /https?:\/\/|\.com\b|\bbit\.ly\b/i },
];

/** Scam markers found in a text (profile bio or inbound message). */
export const detectFlags = (text: string): string[] =>
  SCAM_PATTERNS.filter((p) => p.re.test(text)).map((p) => p.marker);

const HOUR = 3600_000;
const DAY = 24 * HOUR;

/** Threads quieter than this are considered stale candidates for revival. */
const STALE_AFTER = 3 * DAY;
const DEAD_AFTER = 10 * DAY;

const lastMessage = (messages: Message[]): Message | null =>
  messages.at(-1) ?? null;

const theirMessageCount = (messages: Message[]) =>
  messages.filter((m) => m.role === "them").length;

const messageAgeHours = (message: Message | null, now: number): number => {
  if (!message?.sentAt) {
    return 0; // unknown age — treat as fresh
  }

  const sent = Date.parse(message.sentAt);

  return Number.isNaN(sent) ? 0 : Math.max(0, (now - sent) / HOUR);
};

/**
 * Classifies a conversation into the one next action. Scam flags always
 * win — a flagged thread is never worth replying to.
 */
export const triageConversation = (
  conversation: Conversation,
  flags: string[],
  now = Date.now(),
): Triage => {
  const at = now;
  const base = { at };

  if (flags.length > 0) {
    return { ...base, category: "flagged", reason: flags.join(", ") };
  }

  const { messages } = conversation;
  const last = lastMessage(messages);

  if (messages.length === 0 || !last) {
    return { ...base, category: "dead", reason: "No messages yet" };
  }

  const ageHours = messageAgeHours(last, now);
  const lastWasThem = last.role === "them";

  if (lastWasThem) {
    return {
      ...base,
      category: "needs_reply",
      reason: `${conversation.name} replied${ageHours > 24 ? ` ${Math.round(ageHours / 24)}d ago` : " recently"} — draft your answer`,
    };
  }

  // Last message is mine — are they gone, or just slow?
  const promising = theirMessageCount(messages) >= 2;

  if (ageHours >= DEAD_AFTER) {
    return promising
      ? {
          ...base,
          category: "stale",
          reason: `Silent ${Math.round(ageHours / 24)} days after your reply — revive it`,
        }
      : { ...base, category: "dead", reason: "Conversation went nowhere" };
  }

  if (ageHours >= STALE_AFTER && promising) {
    return {
      ...base,
      category: "stale",
      reason: `Quiet ${Math.round(ageHours / 24)} days — send a revival opener`,
    };
  }

  return {
    ...base,
    category: "awaiting",
    reason: `Waiting on ${conversation.name}`,
  };
};

export const TRIAGE_LABELS: Record<TriageCategory, string> = {
  needs_reply: "Needs your reply",
  awaiting: "Waiting on them",
  stale: "Revive",
  dead: "Dead chat",
  flagged: "Flagged",
};

export const TRIAGE_ORDER: TriageCategory[] = [
  "needs_reply",
  "stale",
  "awaiting",
  "dead",
  "flagged",
];
