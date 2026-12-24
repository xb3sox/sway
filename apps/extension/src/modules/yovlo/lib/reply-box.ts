/** What the reply box holds: the text shown and the option it started from. */
export interface ReplyBox {
  text: string;
  base?: string;
}

type Thread = readonly { role: string; content: string }[];

/** Words handed over by Send, and the thread as it was then. */
export interface SentWords {
  text: string;
  thread: Thread;
  /** When Send was tapped: a send logged after it is this one. */
  at?: number;
}

/** Tinder may show line breaks and spaces its own way. */
export const isSameText = (a: string, b: string) =>
  a.replace(/\s+/g, "") === b.replace(/\s+/g, "");

/** What came after `known`. Older history may since have loaded above it. */
const newerThan = (thread: Thread, known: Thread) => {
  // Nothing was known yet: only the end of the thread can be new.
  if (!known.length) return thread.slice(-3);
  for (let i = 0; i + known.length <= thread.length; i++) {
    if (
      known.every(
        (m, j) =>
          m.role === thread[i + j]?.role &&
          m.content === thread[i + j]?.content,
      )
    )
      return thread.slice(i + known.length);
  }
  return [];
};

/**
 * Sent words are only gone once the thread shows them: queued is not sent
 * (Pause, a refusal or a timeout can still stop them).
 */
export const hasArrived = (thread: Thread, sent: SentWords) =>
  newerThan(thread, sent.thread).some(
    (m) => m.role === "me" && isSameText(m.content, sent.text),
  );

/**
 * The box once `sent` arrived: those words leave it (they must not be one tap
 * from going out again) and the draft on offer, if any, takes their place.
 * Anything else the user typed stays.
 */
export const afterArrival = (
  { text, base, previous }: ReplyBox & { previous?: ReplyBox },
  sent: SentWords,
  draft?: string,
): ReplyBox & { previous?: ReplyBox } => ({
  ...(isSameText(text, sent.text)
    ? { text: draft ?? "", base: draft }
    : { text, base }),
  previous:
    previous && isSameText(previous.text, sent.text) ? undefined : previous,
});

/**
 * The box as it is when a chat opens: what the user left (`openBox`), with
 * words handed over by Send gone once the thread shows them.
 */
export const reopenBox = (
  c: { messages: Thread; draft?: { text: string; options?: string[] } },
  left?: ReplyBox & { previous?: ReplyBox; sent?: SentWords },
): ReplyBox & { previous?: ReplyBox; sent?: SentWords } => {
  const box = { ...openBox(c.draft, left), previous: left?.previous };
  const sent = left?.sent;
  return sent && hasArrived(c.messages, sent)
    ? afterArrival(box, sent, c.draft?.text)
    : { ...box, sent };
};

interface NewDraft extends ReplyBox {
  /** The draft that just arrived, if any. */
  next?: string;
  /** The user asked for it (Draft, Regenerate, a mood, an ask); else it arrived by itself. */
  asked: boolean;
}

/** The box holds words the user typed or changed, not yet sent. */
export const isEdit = ({ text, base }: ReplyBox) =>
  Boolean(text.trim()) && text !== base;

/**
 * The user's words to offer back once something else fills the box: the
 * newest edit, else the ones already on offer.
 */
export const wordsToRestore = (
  { text, base }: ReplyBox,
  previous?: ReplyBox,
): ReplyBox | undefined => (isEdit({ text, base }) ? { text, base } : previous);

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
export const onNewDraft = ({ text, base, next, asked }: NewDraft): ReplyBox => {
  if (!asked && isEdit({ text, base })) return { text, base };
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
}

/**
 * The box after the stored draft changes. A request counts once: the first
 * change after it is the asked one, and every later change arrives unasked,
 * so an auto-draft can never ride on an old tap.
 */
export const syncDraft = (
  { text, base, spent }: ReplyState,
  { next, request }: DraftChange,
): ReplyState => ({
  ...onNewDraft({
    text,
    base,
    next,
    asked: request !== null && request !== spent,
  }),
  spent: request,
});
