/** What the reply box holds: the text shown and the option it started from. */
export interface ReplyBox {
  text: string;
  base?: string;
}

export type Thread = readonly { role: string; content: string }[];

/** Words handed over by Send, and the thread as it was then. */
export interface SentWords {
  text: string;
  thread: Thread;
}

/** Tinder may show line breaks and spaces its own way. */
export const isSameText = (a: string, b: string) =>
  a.replace(/\s+/g, "") === b.replace(/\s+/g, "");

/** Whether `whole` holds `part` from message `i` on. */
const isAt = (part: Thread, whole: Thread, i: number) =>
  part.every(
    (m, j) =>
      m.role === whole[i + j]?.role && m.content === whole[i + j]?.content,
  );

/**
 * What came after `known`. Older history may since have loaded above it, or
 * this thread may start later than `known` does.
 */
export const newerThan = (thread: Thread, known: Thread) => {
  // Nothing was known yet: only the end of the thread can be new.
  if (!known.length) return thread.slice(-3);
  const at = thread.findIndex((_, i) => isAt(known, thread, i));
  if (at >= 0) return thread.slice(at + known.length);
  const from = known.findIndex(
    (_, i) => i > 0 && isAt(known.slice(i), thread, 0),
  );
  if (from < 0) return [];
  // A short word can be at both ends: a thread that stops inside `known` is an
  // older copy, with nothing new in it.
  const isOlder = known.some(
    (_, i) =>
      i >= known.length - from &&
      isAt(known.slice(0, i), thread, thread.length - i),
  );
  return isOlder ? [] : thread.slice(known.length - from);
};

/**
 * The thread as the page shows it. It may have read only the last messages so
 * far, or not the newest yet: `synced` then says the rest.
 */
export const pageThread = (page: Thread, synced: Thread): Thread => {
  if (page.some((_, i) => isAt(synced, page, i))) return page;
  // Going back would make messages it already holds look newer than this one.
  if (newerThan(synced, page).length) return synced;
  const shared = page.findLastIndex((_, i) =>
    isAt(page.slice(0, i + 1), synced, synced.length - i - 1),
  );
  return shared < 0 ? page : [...synced, ...page.slice(shared + 1)];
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
