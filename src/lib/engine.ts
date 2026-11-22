import { detectFlags } from "./analyze";
import { storage } from "./storage";
import {
  dispatchSwipe,
  hasRecsCard,
  recsFingerprint,
  recsProfileText,
} from "./tinder";

import type { Profile, Settings } from "./storage";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Smart swipe decision for one card. Passes on the user's boundaries and
 * on bios that push off-app/money (scam patterns); likes everyone else,
 * labelling shared interests. No judging on looks, body or ethnicity.
 */
export const decideSwipe = (
  profileText: string,
  boundaries: Settings["boundaries"],
  me: Pick<Profile, "interests"> | null,
) => {
  const text = profileText.toLowerCase();
  const boundary = boundaries.find(
    (word) =>
      word.trim().length >= 3 && text.includes(word.trim().toLowerCase()),
  );

  if (boundary) {
    return { direction: "pass" as const, label: `✗ ${boundary}` };
  }

  const scam = detectFlags(profileText).find((f) => f !== "link");

  if (scam) {
    return { direction: "pass" as const, label: `✗ ${scam}`, scam };
  }

  const shared = (me?.interests ?? []).filter((i) =>
    text.includes(i.toLowerCase()),
  );

  return {
    direction: "like" as const,
    label: shared.length ? `♥ ${shared.slice(0, 2).join(", ")}` : "♥",
  };
};

let running = false;

/**
 * Auto-swipe engine (autopilot mode only): paced via tinder's own keyboard
 * shortcuts with human-like random delays, session-capped, waits on
 * hidden tabs and the master pause, stops when the stack runs dry.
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
      const [state, settings, automation, profile] = await Promise.all([
        storage.getAutoSwipe(),
        storage.getSettings(),
        storage.getAutomation(),
        storage.getProfile(),
      ]);

      if (settings.mode !== "autopilot") {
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
        profile,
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
