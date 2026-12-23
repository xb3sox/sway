/** What the reply box holds: the text shown and the option it started from. */
export interface ReplyBox {
  text: string;
  base?: string;
}

/** Words handed over by Send, and how often the thread already had them. */
export interface SentWords {
  text: string;
  seen: number;
}

type Thread = readonly { role: string; content: string }[];

const timesSaid = (thread: Thread, text: string) =>
  thread.filter((m) => m.role === "me" && m.content === text).length;

export const sentWords = (thread: Thread, text: string): SentWords => ({
  text,
  seen: timesSaid(thread, text),
});

/**
 * Sent words are only gone once the thread shows them: queued is not sent
 * (Pause, a refusal or a timeout can still stop them).
 */
export const hasArrived = (thread: Thread, sent?: SentWords) =>
  sent !== undefined && timesSaid(thread, sent.text) > sent.seen;

interface NewDraft extends ReplyBox {
  /** The draft that just arrived, if any. */
  next?: string;
  /** The user asked for it (Draft, Regenerate, a mood, an ask); else it arrived by itself. */
  asked: boolean;
  /** What was last sent from this box: no longer an edit to protect. */
  sent?: string;
}

/** The box holds words the user typed or changed, not yet sent. */
export const isEdit = ({ text, base }: ReplyBox, sent?: string) =>
  Boolean(text.trim()) && text !== base && text.trim() !== sent;

/**
 * The user's words to offer back once something else fills the box: the
 * newest edit, else the ones already on offer.
 */
export const wordsToRestore = (
  { text, base }: ReplyBox,
  previous?: ReplyBox,
  sent?: string,
): ReplyBox | undefined =>
  isEdit({ text, base }, sent) ? { text, base } : previous;

/**
 * The box when a chat opens: what the user left in it, unless that was only a
 * suggestion the current draft no longer offers.
 */
export const openBox = (
  draft: { text: string; options?: string[] } | undefined,
  left?: ReplyBox,
): ReplyBox =>
  left && (isEdit(left) || draft?.options?.includes(left.text))
    ? { text: left.text, base: left.base }
    : { text: draft?.text ?? "", base: draft?.text };

/**
 * The box after a new draft arrives. A draft the user asked for replaces the
 * box. One that arrived by itself (auto-drafted) never replaces words the user
 * has typed or changed: those stay until they ask or send them.
 */
export const onNewDraft = ({
  text,
  base,
  next,
  asked,
  sent,
}: NewDraft): ReplyBox => {
  if (!asked && isEdit({ text, base }, sent)) return { text, base };
  return { text: next ?? "", base: next };
};

/** One request for a new draft. A fresh object per tap: identity tells them apart. */
export interface DraftRequest {
  /** What was asked for: a reply, or a way to take it further. */
  way: string;
}

/** The reply box plus the request it has already answered. */
export interface ReplyState extends ReplyBox {
  spent: DraftRequest | null;
}

interface DraftChange {
  next?: string;
  /** The latest request the user made in this chat, if any. */
  request: DraftRequest | null;
  sent?: string;
}

/**
 * The box after the stored draft changes. A request counts once: the first
 * change after it is the asked one, and every later change arrives unasked,
 * so an auto-draft can never ride on an old tap.
 */
export const syncDraft = (
  { text, base, spent }: ReplyState,
  { next, request, sent }: DraftChange,
): ReplyState => ({
  ...onNewDraft({
    text,
    base,
    next,
    asked: request !== null && request !== spent,
    sent,
  }),
  spent: request,
});
