import { isSpanish } from "./language";

import type { Conversation, Message } from "./storage";

/**
 * Personal memory, derived — not stored. Everything YOVLO "learns" is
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
  /** Share of messages written in Spanish. */
  spanishShare: number;
  /** Share of Latin-script messages that start lowercase. */
  lowercaseShare: number;
  /** Share of messages that ask something. */
  questionShare: number;
  /** How the user laughs in text ("haha", "lol", "هههه"), if they do. */
  laugh?: string;
  /** Words the user keeps using (slang, fillers), most used first. */
  words: string[];
  /** Short messages of the user's, from different chats: few-shot examples. */
  examples: string[];
}

const LAUGH =
  /(?<![\p{L}])(a?ha(?:ha)+h?|he(?:he)+|lo+l|lmao+|ه{3,}|خخ+)(?![\p{L}])/iu;

/** Too common to say anything about a style. */
const STOP = new Set(
  (
    "the a an and or but to of in on at for with is are was were be been it its i im i'm you your u ur me my we our they them he she his her this that what how why when where who so do does did dont don't not no yes ok okay just too very really can could would will have has had get got go going about from like know think there here then than if as up out all one some more" +
    " في من على الى إلى عن مع هذا هذه ذلك انا أنا انت أنت هو هي ما لا نعم او أو ثم كان كانت يا و ف بس اللي الي ايش وش شو"
  ).split(" "),
);

const share = (list: string[], test: (m: string) => boolean) =>
  list.length ? list.filter(test).length / list.length : 0;

/** The `n` most counted keys seen at least `min` times. */
const top = (map: Map<string, number>, min: number, n: number) =>
  [...map]
    .filter(([, k]) => k >= min)
    .sort(([, x], [, y]) => y - x)
    .slice(0, n)
    .map(([w]) => w);

export const learnStyle = (conversations: Conversation[]): Style | null => {
  // Every message the user ever sent in a synced chat, old and new.
  const mine = conversations
    .flatMap((c) => c.messages)
    .filter((m) => m.role === "me")
    .map((m) => m.content.trim())
    .filter(Boolean)
    .slice(-500);

  if (mine.length < 5) {
    return null;
  }

  const latin = mine.filter((m) => /^[a-z]/i.test(m));

  const laughs = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const m of mine) {
    const laugh = m.match(LAUGH)?.[1]?.toLowerCase();
    if (laugh) laughs.set(laugh, (laughs.get(laugh) ?? 0) + 1);
    for (const w of new Set(m.toLowerCase().match(/[\p{L}']{2,}/gu) ?? [])) {
      if (!STOP.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
    }
  }
  // One recent example per chat (newest chats first), so no one chat sets the tone.
  const examples = conversations
    .toSorted((x, y) => y.updatedAt - x.updatedAt)
    .map((c) =>
      c.messages
        .filter((m) => m.role === "me")
        .map((m) => m.content.trim())
        .findLast((m) => m.length > 8 && m.length < 140),
    )
    .filter((m): m is string => Boolean(m))
    .slice(0, 8);

  return {
    sample: mine.length,
    avgWords: Math.round(
      mine.reduce((n, m) => n + m.split(/\s+/).length, 0) / mine.length,
    ),
    emojiShare: share(mine, (m) => EMOJI.test(m)),
    arabicShare: share(mine, (m) => ARABIC.test(m)),
    spanishShare: share(mine, isSpanish),
    lowercaseShare: share(latin, (m) => /^[a-z]/.test(m)),
    questionShare: share(mine, (m) => /[?؟]/.test(m)),
    laugh: top(laughs, 2, 1)[0],
    words: top(counts, 3, 6),
    examples: [...new Set(examples)],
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

/**
 * The user's messages that got a lively answer: a long reply, or one that
 * asked something back. What lands, not just what was said.
 */
export const sparked = (conversations: Conversation[], max = 3): string[] =>
  conversations
    .flatMap((c) =>
      c.messages.flatMap((m, i) => {
        const next = c.messages[i + 1];
        const lively =
          next?.role === "them" &&
          (words(next.content) >= 10 || /[?؟]/.test(next.content));
        const text = m.content.trim();
        return m.role === "me" && lively && text.length > 8 && text.length < 140
          ? [text]
          : [];
      }),
    )
    .slice(-max);

/** Prompt lines that make drafts sound like the user and reuse what worked.
 * Examples come only in the chat's language: English samples pull an
 * Arabic draft into English, and the other way round. */
export const memoryPrompt = (
  conversations: Conversation[],
  lang?: "ar" | "en" | "es",
): string => {
  const style = learnStyle(conversations);
  const openers = learnOpeners(conversations);
  // Arabic by script; Spanish and English told apart, so no other-language
  // example pulls the draft away from the chat's language.
  const sameLanguage = (text: string) =>
    !lang ||
    (lang === "ar"
      ? ARABIC.test(text)
      : !ARABIC.test(text) && isSpanish(text) === (lang === "es"));
  const examples = style?.examples.filter(sameLanguage) ?? [];
  const winners = openers.winners.filter(sameLanguage);
  const sparks = sparked(conversations).filter(sameLanguage);
  const emoji = !style
    ? ""
    : style.emojiShare > 0.3
      ? "uses emoji often"
      : style.emojiShare > 0.08
        ? "uses emoji sometimes"
        : "rarely uses emoji";

  const habits = style
    ? [
        style.lowercaseShare > 0.6 && lang !== "ar"
          ? "starts messages in lowercase"
          : "",
        style.laugh ? `laughs with "${style.laugh}"` : "",
        style.questionShare > 0.4
          ? "often asks a question back"
          : style.questionShare < 0.15
            ? "rarely asks questions"
            : "",
        style.words.length
          ? `often uses: ${style.words.filter(sameLanguage).join(", ")}`
          : "",
      ].filter(Boolean)
    : [];

  return [
    style
      ? `The user's style: about ${style.avgWords} words per message, ${emoji}${
          // The chat decides the language; without one, describe the user's.
          lang
            ? ""
            : `, writes ${style.arabicShare > 0.6 ? "mostly in Arabic" : style.arabicShare > 0.2 ? `in Arabic and ${style.spanishShare > (1 - style.arabicShare) / 2 ? "Spanish" : "English"}` : style.spanishShare > 0.5 ? "mostly in Spanish" : "mostly in English"}`
        }${habits.length ? `; ${habits.join("; ")}` : ""}. Match it.`
      : "",
    examples.length
      ? `Examples of how the user writes:\n${examples.map((e) => `- ${e}`).join("\n")}`
      : "",
    winners.length
      ? `Openers of the user's that got replies:\n${winners.map((e) => `- ${e}`).join("\n")}`
      : "",
    sparks.length
      ? `Messages of the user's that got lively replies (do more of this):\n${sparks.map((e) => `- ${e}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
};

const HOUR = 3_600_000;
/** Their reply must be this fresh, and have come this fast, to ask them out. */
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
 * Momentum, not message count: the match answered the user's last message,
 * recently and without a long gap, the chat isn't carried by the user
 * alone, and their replies still have energy. Unknown times never block.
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

  // Their last reply is old, or came long after the user's message before it.
  const replyAt = timeOf(last);
  const before = messages.findLast(
    (m, i) => m.role === "me" && i < messages.length - 1,
  );
  if (now - replyAt > FRESH || replyAt - timeOf(before) > FRESH) return "slow";

  // The user carried it: 3+ messages in a row unanswered, or twice their share.
  const recent = messages.slice(-10);
  let run = 0;
  let longest = 0;
  for (const m of recent) {
    run = m.role === "me" ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  const mine = recent.filter((m) => m.role === "me").length;
  if (longest >= 3 || mine > 2 * (recent.length - mine)) return "oneSided";

  // Fading: their last two replies are one-word answers with no question back.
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
