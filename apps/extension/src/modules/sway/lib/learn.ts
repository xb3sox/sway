import type { Conversation, Message } from "./storage";

/**
 * Personal memory, derived — not stored. Everything SWAY "learns" is
 * recomputed from the synced threads, so it is always current, costs no
 * AI calls, and forgetting a thread forgets what was learned from it.
 */

const EMOJI = /\p{Extended_Pictographic}/u;
const ARABIC = /[؀-ۿ]/;

export interface Style {
  sample: number;
  avgWords: number;
  emojiShare: number;
  arabicShare: number;
  /** Recent short messages of the user's — few-shot voice examples. */
  examples: string[];
}

/** How the user writes, from their own sent messages. */
export const learnStyle = (conversations: Conversation[]): Style | null => {
  const mine = conversations
    .flatMap((c) => c.messages)
    .filter((m) => m.role === "me")
    .map((m) => m.content.trim())
    .filter(Boolean)
    .slice(-300);

  if (mine.length < 5) {
    return null;
  }

  const share = (test: (m: string) => boolean) =>
    mine.filter(test).length / mine.length;

  return {
    sample: mine.length,
    avgWords: Math.round(
      mine.reduce((n, m) => n + m.split(/\s+/).length, 0) / mine.length,
    ),
    emojiShare: share((m) => EMOJI.test(m)),
    arabicShare: share((m) => ARABIC.test(m)),
    examples: [
      ...new Set(mine.filter((m) => m.length > 8 && m.length < 140)),
    ].slice(-5),
  };
};

export interface OpenerStats {
  sent: number;
  replied: number;
  /** Openers that got a reply — the ones worth imitating. */
  winners: string[];
}

/** Which of the user's first messages got an answer. */
export const learnOpeners = (conversations: Conversation[]): OpenerStats => {
  const opened = conversations.filter((c) => c.messages[0]?.role === "me");
  const won = opened.filter((c) => c.messages.some((m) => m.role === "them"));

  return {
    sent: opened.length,
    replied: won.length,
    winners: won.map((c) => c.messages[0]!.content).slice(-3),
  };
};

/** Prompt lines that make drafts sound like the user and reuse what worked. */
/** Prompt lines that make drafts sound like the user and reuse what worked.
 * Examples come only in the chat's language: English samples pull an
 * Arabic draft into English, and the other way round. */
export const memoryPrompt = (
  conversations: Conversation[],
  lang?: "ar" | "en",
): string => {
  const style = learnStyle(conversations);
  const openers = learnOpeners(conversations);
  const sameLanguage = (text: string) =>
    !lang || ARABIC.test(text) === (lang === "ar");
  const examples = style?.examples.filter(sameLanguage) ?? [];
  const winners = openers.winners.filter(sameLanguage);
  const emoji = !style
    ? ""
    : style.emojiShare > 0.3
      ? "uses emoji often"
      : style.emojiShare > 0.08
        ? "uses emoji sometimes"
        : "rarely uses emoji";

  return [
    style
      ? `The user's style: about ${style.avgWords} words per message, ${emoji}${
          // The chat decides the language; without one, describe the user's.
          lang
            ? ""
            : `, writes ${style.arabicShare > 0.6 ? "mostly in Arabic" : style.arabicShare > 0.2 ? "in Arabic and English" : "mostly in English"}`
        }. Match it.`
      : "",
    examples.length
      ? `Examples of how the user writes:\n${examples.map((e) => `- ${e}`).join("\n")}`
      : "",
    winners.length
      ? `Openers of the user's that got replies:\n${winners.map((e) => `- ${e}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
};

const HOUR = 3_600_000;
/** Her reply must be this fresh, and have come this fast, to ask her out. */
const FRESH = 48 * HOUR;

const timeOf = (m?: Message) => (m?.sentAt ? Date.parse(m.sentAt) : Number.NaN);
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Why now is (or isn't) the moment to ask out. Only "ready" is a yes. */
export type DateReadiness =
  | "ready"
  | "planned"
  | "tooEarly"
  | "waiting"
  | "slow"
  | "oneSided"
  | "lowEnergy";

/**
 * Momentum, not message count: she answered the user's last message,
 * recently and without a long gap, the chat isn't carried by the user
 * alone, and her replies still have energy. Unknown times never block.
 */
export const dateReadiness = (
  c: Conversation,
  now = Date.now(),
): DateReadiness => {
  if (c.date || c.flags?.length) return "planned";
  const { messages } = c;
  const theirs = messages.filter((m) => m.role === "them");
  if (messages.length < 8 || theirs.length < 4) return "tooEarly";

  const last = messages.at(-1)!;
  if (last.role === "me") return "waiting";

  // Her last reply is old, or came long after the user's message before it.
  const replyAt = timeOf(last);
  const before = messages.findLast(
    (m, i) => m.role === "me" && i < messages.length - 1,
  );
  if (now - replyAt > FRESH || replyAt - timeOf(before) > FRESH) return "slow";

  // The user carried it: 3+ messages in a row unanswered, or twice her share.
  const recent = messages.slice(-10);
  let run = 0;
  let longest = 0;
  for (const m of recent) {
    run = m.role === "me" ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  const mine = recent.filter((m) => m.role === "me").length;
  if (longest >= 3 || mine > 2 * (recent.length - mine)) return "oneSided";

  // Fading: her last two replies are one-word answers with no question back.
  const lastTwo = theirs.slice(-2);
  if (lastTwo.every((m) => words(m.content) <= 2 && !m.content.includes("?")))
    return "lowEnergy";

  return "ready";
};

/** Warm enough to suggest meeting right now. */
export const dateReady = (c: Conversation, now = Date.now()) =>
  dateReadiness(c, now) === "ready";

const YES =
  /\b(yes|yeah|sure|ok(?:ay)?|deal|sounds good|let'?s do it|works)\b|تمام|اوكي|أكيد|اكيد|يلا|ماشي|موافق/i;

/** After a proposal, their latest reply reads like a yes. */
export const looksConfirmed = (c: Conversation) =>
  c.date?.stage === "proposed" &&
  c.messages.at(-1)?.role === "them" &&
  YES.test(c.messages.at(-1)!.content);

export type MoveKind = "confirm" | "send" | "date" | "reply" | "revive";

export interface Move {
  kind: MoveKind;
  conversation: Conversation;
}

const RANK: Array<[MoveKind, (c: Conversation) => boolean]> = [
  ["confirm", looksConfirmed],
  ["date", (c) => needsReply(c) && dateReady(c)],
  ["send", (c) => needsReply(c) && Boolean(c.draft)],
  ["reply", (c) => needsReply(c)],
  ["revive", (c) => c.triage?.category === "stale"],
];

const needsReply = (c: Conversation) => c.triage?.category === "needs_reply";

/**
 * The most valuable things to do now, best first, one per chat (scams
 * never). A ready date draft ranks as "date" so the invite comes first;
 * chats not opened yet come after every real move.
 */
export const nextMoves = (conversations: Conversation[], limit = 3): Move[] =>
  conversations
    .filter((c) => !c.flags?.length)
    .flatMap((conversation) => {
      const hit = RANK.findIndex(([, test]) => test(conversation));
      // Chats only seen in tinder's list can't be acted on yet: they go last.
      const unread = !conversation.messages.length && conversation.preview;
      return hit < 0
        ? []
        : [
            {
              rank: hit + (unread ? RANK.length : 0),
              kind: RANK[hit]![0],
              conversation,
            },
          ];
    })
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ kind, conversation }) => ({ kind, conversation }));
