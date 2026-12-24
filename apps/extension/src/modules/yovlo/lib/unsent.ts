import type { ReplyBox, SentWords } from "./reply-box";

/** What the reply box held when the user left the chat. */
export interface UnsentReply extends ReplyBox {
  /** The user's own words that a draft replaced, still offered back. */
  previous?: ReplyBox;
  /** Handed over by Send, not yet seen in the thread. */
  sent?: SentWords;
}

/** The date form as the user left it. */
export interface UnsentPlan {
  kind: "coffee" | "dinner" | "activity";
  place: string;
  day: string;
  time: string;
  text: string;
  written: string;
  /** The user's own invitation, when a rewrite took its place. */
  previous?: string;
  /** When it was handed over by Send: kept until the date shows it arrived. */
  sentAt?: number;
  reviewed: string;
}

const createUnsent = <T>() => {
  const byMatch = new Map<string, T>();
  return {
    get: (matchId: string) => byMatch.get(matchId),
    /** Nothing worth keeping (undefined) forgets the chat. */
    set: (matchId: string, value: T | undefined) => {
      if (value) byMatch.set(matchId, value);
      else byMatch.delete(matchId);
    },
    reset: () => byMatch.clear(),
  };
};

/**
 * Unsent work per chat, in memory only: it survives Notes, Back and reopening
 * the chat, and is gone when the panel closes. Never stored, never synced.
 */
export const unsentReplies = createUnsent<UnsentReply>();
export const unsentPlans = createUnsent<UnsentPlan>();

/** Delete all data: nothing typed may outlive it. */
export const forgetUnsent = () => {
  unsentReplies.reset();
  unsentPlans.reset();
};
