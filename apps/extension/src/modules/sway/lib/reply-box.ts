/** What the reply box holds: the text shown and the option it started from. */
export interface ReplyBox {
  text: string;
  base?: string;
}

interface NewDraft extends ReplyBox {
  /** The draft that just arrived, if any. */
  next?: string;
  /** The user asked for it (Draft, Regenerate, a mood); else it arrived by itself. */
  asked: boolean;
}

/**
 * The box after a new draft arrives. A draft the user asked for replaces the
 * box. One that arrived by itself (auto-drafted) never replaces words the user
 * has typed or changed: those stay until they ask.
 */
export const onNewDraft = ({ text, base, next, asked }: NewDraft): ReplyBox => {
  const isEditing = Boolean(text.trim()) && text !== base;
  if (!asked && isEditing) return { text, base };
  return { text: next ?? "", base: next };
};
