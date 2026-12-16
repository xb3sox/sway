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
