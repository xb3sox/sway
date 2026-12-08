import type {
  CardSignals,
  ListEntry,
  SendResult,
  SwipeDirection,
  extractThread,
  parseProfileText,
} from "../tinder";

export type { CardSignals, ListEntry, SendResult, SwipeDirection };

/** Messages of the open thread, oldest first. */
export type Thread = ReturnType<typeof extractThread>;
/** Fields read from the user's own profile page. */
export type ParsedProfile = ReturnType<typeof parseProfileText>;

/** A dating site SWAY runs on. */
export type PlatformId = "tinder";

/**
 * Everything site-specific behind one object: URLs, reading the DOM,
 * sending and swiping. Adding a site is one module implementing this.
 */
export interface Platform {
  id: PlatformId;
  /** Shown to the user ("Open Tinder"). */
  name: string;
  /** Site origin, e.g. https://tinder.com. */
  origin: string;
  /** Tab URL patterns (match the manifest's host permissions). */
  tabUrls: string[];

  // URL match
  /** Is this URL one of the site's pages? */
  matches: (url?: string) => boolean;
  isConversationPage: (url: string) => boolean;
  isRecsPage: (url: string) => boolean;
  isOwnProfilePage: (url: string) => boolean;
  /** Login page shown? null on a neutral page (leave the flag alone). */
  loggedOutState: (doc: Document) => boolean | null;
  /** Match id from a thread URL ("" when not a thread). */
  matchId: (url: string) => string;
  /** Site paths the panel opens. */
  paths: {
    recs: string;
    profile: string;
    settings: string;
    explore: string;
    thread: (matchId: string) => string;
  };

  // Match list and open thread
  readMatchList: (doc: Document) => ListEntry[];
  currentMatchName: (doc: Document) => string;
  extractThread: (doc: Document) => Thread;

  // Send
  composerValue: (doc: Document) => string | null;
  sendIntoComposer: (
    doc: Document,
    text: string,
    mayClick?: () => boolean,
    onClick?: () => void,
  ) => Promise<SendResult>;
  fillImpression: (doc: Document, text: string) => boolean;

  // Swipe
  isSwipePage: (doc: Document, url?: string) => boolean;
  hasRecsCard: (doc: Document) => boolean;
  isCardOpen: (doc: Document) => boolean;
  stackText: (doc: Document) => string;
  recsProfileText: (doc: Document) => string;
  recsFingerprint: (doc: Document) => string;
  cardIdentity: (text: string) => { name?: string; age?: number };
  readCardSignals: (doc: Document) => CardSignals;
  parseProfileText: (text: string) => ParsedProfile;
  openCard: (doc: Document) => void;
  closeCard: (doc: Document) => void;
  nextPhoto: (doc: Document) => void;
  swipe: (doc: Document, direction: SwipeDirection) => void;
  superLike: (doc: Document) => boolean;

  // Limits
  likesGone: (doc: Document) => boolean;
  superLikesLeft: (doc: Document) => number | null;
  /** How long a free account waits for likes to come back. */
  likesBackAfter: number;
}
