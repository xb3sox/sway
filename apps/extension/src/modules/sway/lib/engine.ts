import { detectFlags } from "./analyze";
import { aiLooksFake, fakeSigns, fakeVerdict } from "./fake";
import { misfit, parseCard } from "./prefs";
import { storage } from "./storage";
import { TASTE_READY, cardTraits, tasteFit, withChats } from "./taste";
import {
  closeCard,
  dispatchSwipe,
  hasRecsCard,
  openCard,
  readCardSignals,
  stackText,
  recsFingerprint,
  recsProfileText,
} from "./tinder";

import type { CardInfo, Preferences } from "./prefs";
import type { Activity, Profile, Settings } from "./storage";
import type { Taste } from "./taste";
import type { CardSignals } from "./tinder";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The user's picks and the opened card they're checked against. */
export interface Fit {
  card: CardInfo;
  prefs: Preferences;
  intent: Settings["intent"];
  /** Learned taste; only used once it has enough of the user's own swipes. */
  taste?: Taste;
  /** Badge and photo count of the opened card, for the fake checks. */
  signals?: CardSignals;
}

/** Below this the card clearly isn't the user's type (mean leaning). */
const SKIP_BELOW = -0.7;

/**
 * Smart swipe decision for one card. Passes on the user's boundaries, on
 * bios that push off-app/money (scam patterns) and on cards that miss the
 * user's picks; likes everyone else, labelling shared interests. No
 * judging on looks, body or ethnicity.
 */
export const decideSwipe = (
  profileText: string,
  boundaries: Settings["boundaries"],
  me: Pick<Profile, "interests"> | null,
  fit?: Fit,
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

  // Fake account: clear signs skip it; borderline ones go to the AI (engine).
  const signs = fit?.signals ? fakeSigns(profileText, fit.signals) : [];
  const verdict = fakeVerdict(signs);

  if (verdict === "fake") {
    return { direction: "pass" as const, label: "✗ fake", fake: signs };
  }

  const miss = fit ? misfit(fit.card, fit.prefs, fit.intent) : null;

  if (miss) {
    return { direction: "pass" as const, label: `✗ ${miss}`, miss };
  }

  const taste =
    fit?.taste && fit.taste.swipes >= TASTE_READY
      ? tasteFit(cardTraits(profileText), fit.taste)
      : null;

  // Two known traits at least: one alone is too thin to skip anyone.
  if (taste && taste.known >= 2 && taste.score < SKIP_BELOW) {
    return { direction: "pass" as const, label: "✗ taste" };
  }

  const shared = (me?.interests ?? []).filter((i) =>
    text.includes(i.toLowerCase()),
  );

  // Why it's a like: interests in common first, then what fits their taste.
  const why = [...new Set([...shared, ...(taste?.best ?? [])])].slice(0, 2);

  return {
    direction: "like" as const,
    label: `♥${fit?.signals?.verified ? " ✓" : ""}${why.length ? ` ${why.join(", ")}` : ""}`,
    unsure: verdict === "unsure",
  };
};

/** Auto-swipes since local midnight (the cap is per day). */
export const swipedToday = (activity: Activity[], now = Date.now()) => {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  return activity.filter(
    (a) => a.at >= midnight && (a.kind === "like" || a.kind === "pass"),
  ).length;
};

let running = false;

/**
 * Auto-swipe engine (actions.swipe = auto): paced via tinder's own keyboard
 * shortcuts with human-like random delays, capped per day, waits on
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
      const [settings, automation, profile, activity, taste, conversations] =
        await Promise.all([
          storage.getSettings(),
          storage.getAutomation(),
          storage.getProfile(),
          storage.getActivity(),
          storage.getTaste(),
          storage.getConversations(),
        ]);

      if (settings.actions.swipe !== "auto") {
        await storage.setAutoSwipe({ status: "idle" });
        return;
      }

      if (automation.paused || document.hidden) {
        await storage.setAutoSwipe({ status: "paused" });
        await sleep(4000);
        continue;
      }

      if (swipedToday(activity) >= settings.autoSwipeCap) {
        await storage.setAutoSwipe({ status: "cap" });
        return;
      }

      if (!hasRecsCard(document) || unchanged >= 2) {
        await storage.setAutoSwipe({ status: "noProfiles" });
        return;
      }

      // Open the card like a person would: its full text holds the
      // lifestyle and "Looking for" lines the picks need. Close, then swipe.
      openCard(document);
      await sleep(1200 + Math.random() * 1200);
      const text = stackText(document);
      const signals = readCardSignals(document);
      closeCard(document);
      await sleep(500 + Math.random() * 500);

      const decision = decideSwipe(
        text || recsProfileText(document),
        settings.boundaries,
        profile,
        {
          card: parseCard(text),
          prefs: settings.prefs,
          intent: settings.intent,
          taste: settings.useTaste
            ? withChats(taste, conversations)
            : undefined,
          signals,
        },
      );
      // A borderline card: one AI read before liking (no AI = like stands).
      const fake =
        "unsure" in decision && decision.unsure
          ? await aiLooksFake(text)
          : false;
      const direction = fake ? "pass" : decision.direction;
      const label = fake ? "✗ fake (AI)" : decision.label;

      dispatchSwipe(document, direction);
      await storage.logActivity(direction, label);
      await storage.setAutoSwipe({ status: "running", lastAction: label });

      await sleep(2500 + Math.random() * 4000);

      const next = recsFingerprint(document);
      unchanged = next === fingerprint ? unchanged + 1 : 0;
      fingerprint = next;
    }
  } finally {
    running = false;
  }
};
