import { storage } from "./storage";
import { dispatchSwipe, hasRecsCard, recsFingerprint, recsProfileText } from "./tinder";

import type { Goal, Settings } from "./storage";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Words of 5+ letters from the goal — a profile mentioning one is a goal match. */
const goalKeywords = (goal: Goal | null) =>
  goal
    ? [...new Set(goal.text.toLowerCase().split(/[^a-z؀-ۿ]+/))]
        .filter((word) => word.length >= 5)
        .slice(0, 10)
    : [];

/** Swipe decision for one profile: boundaries pass, everything else likes. */
export const decideSwipe = (
  profileText: string,
  boundaries: Settings["boundaries"],
  goal: Goal | null,
) => {
  const text = profileText.toLowerCase();
  const boundary = boundaries.find(
    (word) => word.trim().length >= 3 && text.includes(word.trim().toLowerCase()),
  );

  if (boundary) {
    return { direction: "pass" as const, label: `✗ boundary: ${boundary}` };
  }

  const goalMatch = goalKeywords(goal).find((word) => text.includes(word));

  return {
    direction: "like" as const,
    label: goalMatch ? `♥ liked · goal: ${goalMatch}` : "♥ liked",
  };
};

let running = false;

/**
 * Auto-swipe engine (off by default): paced via tinder's own keyboard
 * shortcuts, session-capped, waits on hidden tabs and the master pause,
 * stops when the stack runs dry. The content-script watchdog re-arms it.
 */
export const startAutoSwipe = async () => {
  if (running) {
    return;
  }

  running = true;
  let fingerprint = recsFingerprint(document);
  let unchanged = 0;

  try {
    for (;;) {
      const [state, settings, automation, goal] = await Promise.all([
        storage.getAutoSwipe(),
        storage.getSettings(),
        storage.getAutomation(),
        storage.getGoal(),
      ]);

      if (!state.enabled) {
        await storage.setAutoSwipe({ status: "idle" });
        return;
      }

      if (automation.paused || document.hidden) {
        await storage.setAutoSwipe({ status: "paused" });
        await sleep(4000);
        continue;
      }

      if (state.liked + state.passed >= settings.autoSwipeCap) {
        await storage.setAutoSwipe({ status: "cap" });
        return;
      }

      if (!hasRecsCard(document) || unchanged >= 2) {
        await storage.setAutoSwipe({ status: "noProfiles" });
        return;
      }

      const { direction, label } = decideSwipe(
        recsProfileText(document),
        settings.boundaries,
        goal,
      );

      dispatchSwipe(document, direction);
      await storage.setAutoSwipe({
        status: "running",
        liked: state.liked + (direction === "like" ? 1 : 0),
        passed: state.passed + (direction === "pass" ? 1 : 0),
        lastAction: label,
      });

      await sleep(2500 + Math.random() * 4000);

      const next = recsFingerprint(document);
      unchanged = next === fingerprint ? unchanged + 1 : 0;
      fingerprint = next;
    }
  } finally {
    running = false;
  }
};
