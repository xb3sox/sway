import type { Conversation } from "./storage";

export interface MatchGroups {
  /** Matches with a drafted opener, newest first. */
  ready: Conversation[];
  /** Matches without one, newest first. */
  sayHi: Conversation[];
}

const newestFirst = (a: Conversation, b: Conversation) =>
  b.updatedAt - a.updatedAt;

/** Splits new matches by whether an opener is already drafted. */
export const groupMatches = (matches: Conversation[]): MatchGroups => ({
  ready: matches.filter((c) => c.draft).sort(newestFirst),
  sayHi: matches.filter((c) => !c.draft).sort(newestFirst),
});
