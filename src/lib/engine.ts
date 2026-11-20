import { storage } from "./storage";

import type { Goal } from "./storage";
import {
  dispatchSwipe,
  hasRecsCard,
  recsFingerprint,
  recsProfileText,
  type SwipeDirection,
} from "./tinder";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let swipeStop: (() => void) | null = null;

/**
 * Hidden auto-swipe engine (off by default, switched in settings):
 * paced via tinder's own keyboard shortcuts, session-capped, paused on
 * hidden tabs, stops when the stack runs dry, and passes profiles that
 * hit one of the user's boundary keywords.
 */
export const startAutoSwipe = () => {
  if (swipeStop) {
    return swipeStop;
  }

  let cancelled = false;
  let fingerprint = "";
  let unchanged = 0;

  void (async () => {
    for (;;) {
      if (cancelled || document.visibilityState !== "visible") {
        await sleep(4000);
        continue;
      }

      const [state, settings, automation] = await Promise.all([
        storage.getAutoSwipe(),
        storage.getSettings(),
        storage.getAutomation(),
      ]);

      // Master pause (popup switch) overrides everything.
      if (automation.paused) {
        await storage.setAutoSwipe({ status: "paused" });
        return;
      }

      if (!state.enabled) {
        return;
      }

      if (state.liked + state.passed >= Math.min(state.cap, settings.autoSwipeCap)) {
        await storage.setAutoSwipe({ status: "cap" });
        return;
      }

      if (!hasRecsCard(document)) {
        await storage.setAutoSwipe({ status: "noProfiles" });
        return;
      }

      const profileText = recsProfileText(document).toLowerCase();
      const boundary = settings.boundaries.find(
        (word) => word.length >= 5 && profileText.includes(word.toLowerCase()),
      );
      const direction: SwipeDirection = boundary ? "pass" : "like";

      const goal = await storage.getGoal<Goal | null>(null);
      const goalKeywords = goal
        ? [
            ...new Set(
              goal.text
                .toLowerCase()
                .split(/[^a-z؀-ۿ]+/)
                .filter((word) => word.length >= 5),
            ),
          ].slice(0, 10)
        : [];
      const goalMatch = goalKeywords.find((word) =>
        profileText.includes(word),
      );

      dispatchSwipe(document, direction);

      await storage.setAutoSwipe({
        liked: state.liked + (direction === "like" ? 1 : 0),
        passed: state.passed + (direction === "pass" ? 1 : 0),
        lastAction: boundary
          ? `✗ boundary: ${boundary}`
          : goalMatch
            ? `♥ liked · goal: ${goalMatch}`
            : direction === "like"
              ? "♥ liked"
              : "✗ passed",
      });

      await sleep(2500 + Math.random() * 4000);

      if (cancelled) {
        return;
      }

      const next = recsFingerprint(document);

      if (next === fingerprint) {
        unchanged += 1;

        if (unchanged >= 2) {
          await storage.setAutoSwipe({ status: "noProfiles" });
          return;
        }
      } else {
        unchanged = 0;
        fingerprint = next;
      }
    }
  })();

  swipeStop = () => {
    cancelled = true;
    swipeStop = null;
  };

  return swipeStop;
};
