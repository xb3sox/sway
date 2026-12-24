import type { Conversation, Message, Triage, TriageCategory } from "./storage";

/**
 * Deterministic analysis — free, instant, offline. Scam detection and
 * thread triage never need an AI call; AI is reserved for understanding
 * people and drafting.
 *
 * Detection runs on the LAST INBOUND message only: numbers exchanged later
 * in a legit conversation are not a scam signal. Patterns cover English
 * and Arabic.
 */

/** Flag codes are stable ids; the UI translates them (`flag.<code>`). */
export type FlagCode =
  | "phone"
  | "snapchat"
  | "instagram"
  | "telegram"
  | "whatsapp"
  | "crypto"
  | "investment"
  | "money"
  | "pressure"
  | "link";

const SCAM_PATTERNS: Array<{ code: FlagCode; re: RegExp }> = [
  // 8+ digits with at most one separator between them (dates are stripped first).
  { code: "phone", re: /(?:\+?\d[\s().-]?){7,}\d/ },
  {
    code: "snapchat",
    re: /\bsnap(?:chat)?\b[^.]{0,24}(@|\badd\b|\buser\b|اسمي)|@\w+\s*\bsnap|سناب/i,
  },
  {
    code: "instagram",
    re: /\binsta(?:gram)?\b[^.]{0,24}(@|\badd\b|\bfollow\b|اسمي)|@\w+\s*\binsta|انستا/i,
  },
  {
    code: "telegram",
    re: /\btelegram\b[^.]{0,24}(@|\badd\b|\bjoin\b|اسمي)|@\w+\s*\btelegram|تيليجرام|تلغرام/i,
  },
  { code: "whatsapp", re: /\bwhats\s?app\b|واتس/i },
  {
    code: "crypto",
    re: /\b(?:crypto|bitcoin|usdt|binance|forex|trading signals?)\b|كريبتو|بيتكوين/i,
  },
  {
    code: "investment",
    re: /\b(?:invest|profit|earnings?|portfolio)\b[^.]{0,40}\b(?:weekly|daily|guaranteed)\b|استثمار|أرباح/i,
  },
  {
    code: "money",
    re: /\b(?:send|lend|need|borrow)\b[^.]{0,24}\b(?:money|cash|\$\s?\d+)|\bgift ?cards?\b|\bwestern union\b|\bpaypal\b|\bcash ?app\b|حوال[ةه]|فلوس|سلف[ةه]?|تحويل/i,
  },
  {
    code: "pressure",
    re: /\bwhy (?:won'?t|don'?t) you\b|\bprove (?:it|you)\b|\bdon'?t you trust\b|\bhurry\b|اثبت|ليش ما ترد/i,
  },
  { code: "link", re: /https?:\/\/|\bbit\.ly\b/i },
];

const DATE =
  /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g;

/** Arabic-Indic digits → ASCII, dates removed, so one phone rule fits all. */
const normalize = (text: string) =>
  text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(DATE, " ");

/** Scam/safety flags found in a text (the last inbound message, or a bio). */
export const detectFlags = (text: string): FlagCode[] => {
  const clean = normalize(text);

  return SCAM_PATTERNS.filter((p) => p.re.test(clean)).map((p) => p.code);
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
    return {
      at,
      category: "needs_reply",
      reason: "New match — open with something",
    };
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
    return {
      at,
      category: "stale",
      reason: `Quiet ${days} days — worth a revival`,
    };
  }

  if (age >= DEAD_AFTER) {
    return { at, category: "dead", reason: "Went nowhere" };
  }

  return { at, category: "awaiting", reason: `Waiting on ${name}` };
};

/** Safety first: flagged threads sit on top so they are never missed. */
export const TRIAGE_ORDER: TriageCategory[] = [
  "flagged",
  "needs_reply",
  "stale",
  "awaiting",
  "dead",
];

/** Recomputes flags (any inbound message: a scam ask stays flagged) + triage. */
/** The off-app flag each contact ask is about; their answer to it isn't a scam. */
export const WAY_FLAG = {
  number: "phone",
  snapchat: "snapchat",
  instagram: "instagram",
} as const satisfies Record<string, FlagCode>;

export const withTriage = (
  conversation: Omit<Conversation, "triage" | "flags">,
  now = Date.now(),
): Conversation => {
  // A list stub (never opened) is judged by its preview line.
  const messages = conversation.messages.length
    ? conversation.messages
    : conversation.preview
      ? [conversation.preview]
      : [];
  // The user asked for their Snapchat / number: them sending it is the answer.
  // Only their first reply carrying it is exempt; anything after is judged.
  const ask = conversation.askedFor;
  const code = ask && ask.way !== "date" ? WAY_FLAG[ask.way] : null;
  const answer =
    ask && code
      ? messages.find(
          (m) =>
            m.role === "them" &&
            (!m.sentAt || Date.parse(m.sentAt) >= ask.at - 60_000) &&
            detectFlags(m.content).includes(code),
        )
      : undefined;
  const expected = (m: Message): string | null => (m === answer ? code : null);
  // The user's "it's safe" decision wins over the rules.
  const flags = conversation.safe
    ? []
    : [
        ...new Set(
          messages
            .filter((m) => m.role === "them")
            .flatMap((m) =>
              detectFlags(m.content).filter((f) => f !== expected(m)),
            ),
        ),
      ];

  return {
    ...conversation,
    triage: triageConversation({ ...conversation, messages }, flags, now),
    flags: flags.length > 0 ? flags : undefined,
  };
};

const ORDINAL =
  "first|second|third|primer[oa]?|segund[oa]|tercer[oa]?|الأول|الثاني|الثالث";
const COUNT = "\\p{Nd}+|one|two|three|[abc]";
const LABEL =
  "option|reply|message|opción|respuesta|mensaje|الخيار|خيار|الرد|رد";
const PLACEHOLDER = new RegExp(
  `^(|${COUNT}|${ORDINAL}|direct|playful|warm|text|string|(the |your )?message text( written out in full.*)?|(${LABEL}) ?(${COUNT}|${ORDINAL})|(${ORDINAL}) (${LABEL}))$`,
  "u",
);

/** The labeled answer's format, copied into the message itself. */
const FORMAT =
  /^\s*["']?message["']?\s*:|(?<!\p{L})(meeting|reuni[oó]n|quedar|اجتماع|لقاء)["']?\s*[:=]\s*["']?(yes|no|true|false|s[ií]|نعم|لا)(?!\p{L})/iu;

/**
 * Not a message at all: a bare number, a label or punctuation that a model
 * copied from the answer format ("first", "2)", "Option 3", "الأول"), or a
 * text with that format in it ("love it! meeting: no").
 */
export const isPlaceholder = (text: string) => {
  if (!text.trim()) return false; // no reply at all, not a copied one
  if (FORMAT.test(text)) return true;
  const words = text
    .toLowerCase()
    .replace(
      /[^\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]+/gu,
      " ",
    )
    .trim();
  return PLACEHOLDER.test(words);
};
