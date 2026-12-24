import { Flag } from "@workspace/flags";
import { logger } from "@workspace/shared/logger";

import { storage } from "./storage";

/** Public switches endpoint on the site (no auth, no user data sent). */
export const FLAGS_PATH = "/api/yovlo/flags";

/** How often the kill switches are re-read with the panel closed. */
export const FLAGS_ALARM = "yovlo-flags";
export const FLAGS_EVERY_MINUTES = 1;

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
    // A failed fetch writes nothing: the stored values stay (an Off stays off).
    await refresh?.();
    const [region, automation, photos, known] = await Promise.all([
      getBooleanFlag(Flag.YOVLO_AUTOMATION_REGION, false),
      getBooleanFlag(Flag.YOVLO_AUTOMATION, true),
      getBooleanFlag(Flag.YOVLO_PHOTO_OPENERS, true),
      storage.getKillSwitches(),
    ]);
    // First, so whoever sees automation go off can also see why. No answer:
    // the last one runs out by itself (see regionAllows).
    if (region !== null) await storage.setAutoRegion(region);
    // A flag that failed to evaluate keeps its last value (an Off stays off).
    await storage.setKillSwitches({
      automation: automation ?? known.automation,
      photos: photos ?? known.photos,
    });
  };
  /** One check at a time, in order: an older read never lands after a newer one. */
  let checking = Promise.resolve();
  const checkFlagsLogged = () => {
    checking = checking
      .then(checkFlags)
      .catch((error: unknown) => logger.warn("[yovlo] kill switches", error));
  };

  checkFlagsLogged();
  onFlagsChange?.(checkFlagsLogged);
  void alarms.create(FLAGS_ALARM, { periodInMinutes: FLAGS_EVERY_MINUTES });
  alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === FLAGS_ALARM) checkFlagsLogged();
  });
};
