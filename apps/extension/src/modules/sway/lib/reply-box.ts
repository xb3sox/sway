/** What the reply box holds: the text shown and the option it started from. */
export interface ReplyBox {
  text: string;
  base?: string;
}

interface NewDraft extends ReplyBox {
  /** The draft that just arrived, if any. */
  next?: string;
  /** The user asked for it (Draft, Regenerate, a mood, an ask); else it arrived by itself. */
  asked: boolean;
  /** What was last sent from this box: no longer an edit to protect. */
  sent?: string;
}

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
  const isEditing =
    Boolean(text.trim()) && text !== base && text.trim() !== sent;
  if (!asked && isEditing) return { text, base };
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
