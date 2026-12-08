import {
  LIKES_BACK_AFTER,
  cardIdentity,
  closeCard,
  composerValue,
  currentMatchName,
  dispatchSwipe,
  extractThread,
  fillImpression,
  hasRecsCard,
  isCardOpen,
  isConversationPage,
  isOwnProfilePage,
  isRecsPage,
  isSwipePage,
  likesGone,
  loggedOutState,
  nextPhoto,
  openCard,
  parseProfileText,
  readCardSignals,
  readMatchList,
  recsFingerprint,
  recsProfileText,
  sendIntoComposer,
  stackText,
  superLike,
  superLikesLeft,
  tinderMatchId,
} from "../tinder";

import type { Platform } from "./types";

const TINDER_URL = /^https:\/\/([\w-]+\.)?tinder\.com\//;

export const tinder: Platform = {
  id: "tinder",
  name: "Tinder",
  origin: "https://tinder.com",
  tabUrls: ["https://tinder.com/*", "https://*.tinder.com/*"],

  matches: (url) => TINDER_URL.test(url ?? ""),
  isConversationPage,
  isRecsPage,
  isOwnProfilePage,
  loggedOutState: (doc) => loggedOutState(doc),
  matchId: tinderMatchId,
  // Tinder web has no bare /app/messages page: chats live in the side list.
  paths: {
    recs: "/app/recs",
    profile: "/app/profile",
    settings: "/app/settings",
    explore: "/app/explore",
    thread: (matchId) => `/app/messages/${matchId}`,
  },

  readMatchList,
  currentMatchName,
  extractThread,

  composerValue,
  sendIntoComposer,
  fillImpression,

  isSwipePage,
  hasRecsCard,
  isCardOpen,
  stackText,
  recsProfileText,
  recsFingerprint,
  cardIdentity,
  readCardSignals,
  parseProfileText,
  openCard,
  closeCard,
  nextPhoto,
  swipe: dispatchSwipe,
  superLike,

  likesGone,
  superLikesLeft,
  likesBackAfter: LIKES_BACK_AFTER,
};
