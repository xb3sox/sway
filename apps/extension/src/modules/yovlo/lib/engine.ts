import { detectFlags } from "./analyze";
import { aiLooksFake, fakeSigns, fakeVerdict } from "./fake";
import { activePlatform } from "./platforms";
import { misfit, parseCard } from "./prefs";
import { storage } from "./storage";
import { TASTE_READY, cardTraits, tasteFit, withChats } from "./taste";

import type { CardSignals, Platform } from "./platforms";
import type { CardInfo, Preferences } from "./prefs";
import type { Activity, Profile, Settings } from "./storage";
import type { Taste } from "./taste";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const between = (min: number, max: number) => min + Math.random() * (max - min);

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
/** Above this (3+ known traits) the card is very much the user's type. */
const STAR_ABOVE = 0.6;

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
  // Worth a Super Like: strongly the user's type, or verified with a lot in
  // common (and not against their taste). Never on a borderline card.
  const star =
    signs.length === 0 &&
    ((taste !== null && taste.known >= 3 && taste.score >= STAR_ABOVE) ||
      (Boolean(fit?.signals?.verified) &&
        shared.length >= 2 &&
        (taste?.score ?? 0) >= 0));

  return {
    direction: "like" as const,
    label: `♥${fit?.signals?.verified ? " ✓" : ""}${why.length ? ` ${why.join(", ")}` : ""}`,
    unsure: verdict === "unsure",
    star,
  };
};

const SWIPES = new Set(["like", "superLike", "pass"]);

/** Auto-swipes since local midnight (the cap is per day). */
export const swipedToday = (activity: Activity[], now = Date.now()) => {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  return activity.filter((a) => a.at >= midnight && SWIPES.has(a.kind)).length;
};

/** Super Likes YOVLO used since local midnight. */
export const starredToday = (activity: Activity[], now = Date.now()) => {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  return activity.filter(
    (a) => a.at >= midnight && a.kind === "superLike" && a.via === "auto",
  ).length;
};

let running = false;

/**
 * Auto-swipe engine (actions.swipe = auto): paced via tinder's own keyboard
 * shortcuts with human-like random delays, capped per day, waits on
 * hidden tabs and the master pause, stops when the stack runs dry.
 */
const today = (now = new Date()) => now.toISOString().slice(0, 10);

/** The first picked Explore category not swiped through today. */
export const nextHub = (
  picked: string[],
  done: Record<string, string> = {},
  day = today(),
) => picked.find((hub) => done[hub] !== day) ?? null;

/** Goes to the Explore grid like a tap on Tinder's own link (no reload). */
const openExplore = (doc: Document) => {
  const link = doc.querySelector<HTMLAnchorElement>('a[href="/app/explore"]');
  link?.click();
  return Boolean(link);
};

/** Auto-swipe may act right now: swipe on Auto, not paused, a visible tab. */
export const swipeAllowed = (
  settings: Pick<Settings, "actions">,
  paused: boolean,
  hidden: boolean,
) => settings.actions.swipe === "auto" && !paused && !hidden;

/** Same swipe card: name and age match (both unknown counts as the same). */
export const sameCard = (
  a: { name?: string; age?: number },
  b: { name?: string; age?: number },
) => a.name === b.name && a.age === b.age;

export const startAutoSwipe = async (
  platform: Platform = activePlatform(location.href),
) => {
  if (running) {
    return;
  }

  running = true;
  let fingerprint = platform.recsFingerprint(document);
  let unchanged = 0;
  // Human pacing: a short break every 20-35 swipes, like a person would.
  let untilBreak = Math.round(between(20, 35));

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

      // Left the swipe stack (chats, profile…): stop; the watchdog restarts it.
      if (!platform.isSwipePage(document)) {
        await storage.setAutoSwipe({ status: "idle" });
        return;
      }

      if (automation.paused || document.hidden) {
        await storage.setAutoSwipe({ status: "paused" });
        await sleep(4000);
        continue;
      }

      // Tinder said the free likes ran out: wait for them, never the upsell.
      const swipeState = await storage.getAutoSwipe();
      if (
        (swipeState.likesOutUntil ?? 0) > Date.now() ||
        platform.likesGone(document)
      ) {
        await storage.setAutoSwipe({
          status: "outOfLikes",
          likesOutUntil: Math.max(
            swipeState.likesOutUntil ?? 0,
            platform.likesGone(document)
              ? Date.now() + platform.likesBackAfter
              : 0,
          ),
        });
        return;
      }

      if (swipedToday(activity) >= settings.autoSwipeCap) {
        await storage.setAutoSwipe({ status: "cap" });
        return;
      }

      if (!platform.hasRecsCard(document) || unchanged >= 2) {
        // This stack is done: on to the next Explore category the user picked.
        const hub = nextHub(settings.exploreHubs, swipeState.hubsDone);
        if (hub && openExplore(document)) {
          await storage.setHubRequest({ hub, at: Date.now() });
          await storage.setAutoSwipe({
            status: "running",
            lastAction: `→ ${hub}`,
            hubsDone: { ...swipeState.hubsDone, [hub]: today() },
          });
          return;
        }
        await storage.setAutoSwipe({ status: "noProfiles" });
        return;
      }

      // Open the card like a person would: its full text holds the
      // lifestyle and "Looking for" lines the picks need. Close, then swipe.
      // The card this decision is about (name and age stay the same across
      // its photos): swipe only while it is still the one on top. Tinder
      // shows no profile id; an unreadable name falls back to no check.
      const judged = platform.cardIdentity(platform.stackText(document));
      const onTop = () =>
        sameCard(judged, platform.cardIdentity(platform.stackText(document)));
      platform.openCard(document);
      await sleep(between(1200, 2400));
      // Look at a photo or two first, as a person does (not every time).
      for (let i = Math.floor(between(0, 3)); i > 0; i--) {
        platform.nextPhoto(document);
        await sleep(between(700, 1500));
      }
      const text = platform.stackText(document);
      const signals = platform.readCardSignals(document);
      const who = platform.cardIdentity(
        text || platform.recsProfileText(document),
      );
      platform.closeCard(document);
      await sleep(500 + Math.random() * 500);
      // The user navigated away or swiped meanwhile: never swipe blind.
      if (!platform.isSwipePage(document) || !onTop()) continue;

      const decision = decideSwipe(
        text || platform.recsProfileText(document),
        settings.boundaries,
        profile,
        {
          card: { ...parseCard(text), verified: signals.verified },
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
      // The card took seconds (and maybe an AI read): the user may have
      // paused, turned swiping off, left the tab or moved the stack on.
      // Check again, then act.
      const [nowSettings, nowAutomation] = await Promise.all([
        storage.getSettings(),
        storage.getAutomation(),
      ]);
      if (
        !swipeAllowed(nowSettings, nowAutomation.paused, document.hidden) ||
        !platform.isSwipePage(document) ||
        !onTop()
      )
        continue;
      // A top-fit card gets a Super Like: within the user's daily number,
      // only while Tinder shows free ones left (never the paid upsell).
      const star =
        !fake &&
        "star" in decision &&
        decision.star &&
        starredToday(activity) < settings.superLikes &&
        (platform.superLikesLeft(document) ?? 0) > 0 &&
        platform.superLike(document);
      const label = fake
        ? "✗ fake (AI)"
        : star
          ? `★${decision.label.slice(1)}`
          : decision.label;

      if (!star) platform.swipe(document, direction);
      // A like the paywall stopped: not logged, swiping waits for likes.
      if (direction === "like" && !star) {
        await sleep(900);
        if (platform.likesGone(document)) {
          await storage.setAutoSwipe({
            status: "outOfLikes",
            likesOutUntil: Date.now() + platform.likesBackAfter,
          });
          return;
        }
      }
      // "Liked Sara, 26" when the card shows both; the decision mark otherwise.
      await storage.logActivity(
        star ? "superLike" : direction,
        who.name ? `${who.name}, ${who.age}` : label,
        "auto",
      );
      await storage.setAutoSwipe({ status: "running", lastAction: label });

      await sleep(between(2500, 6500));
      if (--untilBreak <= 0) {
        await storage.setAutoSwipe({ status: "running", lastAction: "☕" });
        await sleep(between(60_000, 180_000));
        untilBreak = Math.round(between(20, 35));
      }

      const next = platform.recsFingerprint(document);
      unchanged = next === fingerprint ? unchanged + 1 : 0;
      fingerprint = next;
    }
  } finally {
    running = false;
  }
};
