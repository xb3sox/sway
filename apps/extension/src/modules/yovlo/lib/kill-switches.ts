import { storage as browserStorage } from "wxt/utils/storage";

import { Flag } from "@workspace/flags";
import { logger } from "@workspace/shared/logger";

import { KEYS, hasAuto, storage } from "./storage";

import type { AutomationState, Settings } from "./storage";

/** Public switches endpoint on the site (no auth, no user data sent). */
export const FLAGS_PATH = "/api/yovlo/flags";

/** How often the kill switches are re-read with the panel closed. */
export const FLAGS_ALARM = "yovlo-flags";
export const FLAGS_EVERY_MINUTES = 1;
/** The same while they have nothing to stop (see hasSomethingToStop). */
const IDLE_EVERY_MINUTES = 15;

/**
 * An action on Auto, or photo openers (also behind drafts the user asks for).
 * The saved settings count: a switched-off Autopilot still waits for its yes.
 */
const hasSomethingToStop = async () => {
  const { actions, usePhotos } = await storage.getSavedSettings();
  return hasAuto(actions) || usePhotos;
};

interface KillSwitchDeps {
  /** Fetches fresh flags before each read; a throw skips that check. */
  refresh?: () => Promise<void>;
  /** `null` when the flag could not be evaluated. */
  getBooleanFlag: (
    flag: string,
    defaultValue: boolean,
  ) => Promise<boolean | null>;
  onFlagsChange?: (listener: () => void) => void;
  alarms: {
    get: (name: string) => Promise<{ periodInMinutes?: number } | undefined>;
    create: (name: string, info: { periodInMinutes: number }) => unknown;
    onAlarm: {
      addListener: (listener: (alarm: { name: string }) => void) => void;
    };
  };
}

/**
 * Kill switches apply even if the panel never opens: the flags are stored,
 * and every settings read (the Tinder tab's, each tick) applies them.
 */
export const registerKillSwitches = ({
  refresh,
  getBooleanFlag,
  onFlagsChange,
  alarms,
}: KillSwitchDeps) => {
  const checkFlags = async () => {
    // Read first: what is turned on from here on waits for the next check.
    const asked = await storage.getAsked();
    // A failed fetch writes nothing: the stored values stay (an Off stays off).
    await refresh?.();
    const [region, automation, photos, known] = await Promise.all([
      getBooleanFlag(Flag.YOVLO_AUTOMATION_REGION, false),
      getBooleanFlag(Flag.YOVLO_AUTOMATION, true),
      getBooleanFlag(Flag.YOVLO_PHOTO_OPENERS, true),
      storage.getKillSwitches(),
    ]);
    // A flag that failed to evaluate keeps its last value (an Off stays off).
    const saveSwitches = () =>
      storage.setKillSwitches({
        automation: automation ?? known.automation,
        photos: photos ?? known.photos,
      });
    // A no is saved before the switches and a yes after them: whoever sees
    // automation off can also see why. No answer: the last one runs out by
    // itself (see regionAllows).
    if (region === false) await storage.setAutoRegion(false);
    await saveSwitches();
    if (region) await storage.setAutoRegion(true);
    // Autopilot's open cancel window closes with either Off, so its message
    // stops there. A Send the user tapped has no window and still goes.
    if (
      (region === false || automation === false) &&
      (await storage.getAutoHold())
    )
      await storage.setAutoHold(null);
    // Only with every answer in: then what was turned on before may run.
    if (region !== null && automation !== null && photos !== null)
      await storage.setCheckedFor(asked);
    // Last: a check cut short (the background stopped) is made again at the
    // next start.
    await storage.setFlagsCheckedAt(Date.now());
  };
  /** One check at a time, in order: an older read never lands after a newer one. */
  let checking = Promise.resolve();
  const checkFlagsLogged = () => {
    checking = checking
      .then(checkFlags)
      .catch((error: unknown) => logger.warn("[yovlo] kill switches", error));
  };

  /**
   * Sets the pace the saved settings need; true when it just became the quick
   * one. An alarm already at that pace is left alone: set again, it starts
   * over, and the background restarts more often than every 15 minutes.
   */
  const setPace = async (): Promise<Pace> => {
    const [isQuick, alarm] = await Promise.all([
      hasSomethingToStop(),
      alarms.get(FLAGS_ALARM),
    ]);
    const periodInMinutes = isQuick ? FLAGS_EVERY_MINUTES : IDLE_EVERY_MINUTES;
    const isNew = alarm?.periodInMinutes !== periodInMinutes;
    if (isNew) await alarms.create(FLAGS_ALARM, { periodInMinutes });
    return { isQuick, becameQuick: isQuick && isNew };
  };
  /** One at a time, so two quick changes can't leave the older pace. */
  let pacing: Promise<unknown> = Promise.resolve();
  const follow = (needsCheck: (pace: Pace) => boolean | Promise<boolean>) => {
    const paceThenCheck = async () => {
      if (await needsCheck(await setPace())) checkFlagsLogged();
    };
    pacing = pacing.then(paceThenCheck).catch((error: unknown) => {
      logger.warn("[yovlo] kill switch pace", error);
      checkFlagsLogged();
    });
  };

  // The background starts again on every wake: with nothing to stop, only
  // once the last check is old.
  follow(async ({ isQuick }) => {
    if (isQuick) return true;
    const age = Date.now() - (await storage.getFlagsCheckedAt());
    return age < 0 || age >= IDLE_EVERY_MINUTES * 60_000;
  });
  // Turned on or resumed: that waits for a check of its own (see Asked).
  browserStorage.watch<Settings>(`local:${KEYS.settings}`, (now, before) => {
    const isAsked =
      now?.asked?.auto !== before?.asked?.auto ||
      now?.asked?.photos !== before?.asked?.photos;
    follow(({ isQuick, becameQuick }) => becameQuick || (isQuick && isAsked));
  });
  browserStorage.watch<AutomationState>(
    `local:${KEYS.automation}`,
    (now, before) => {
      if (now?.asked !== before?.asked) follow(({ isQuick }) => isQuick);
    },
  );
  // Delete all data took the answers too: ask again.
  browserStorage.watch<number>(`local:${KEYS.flagsCheckedAt}`, (at) => {
    if (!at) follow(() => true);
  });
  onFlagsChange?.(checkFlagsLogged);
  alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === FLAGS_ALARM) checkFlagsLogged();
  });
};

interface Pace {
  isQuick: boolean;
  becameQuick: boolean;
}
