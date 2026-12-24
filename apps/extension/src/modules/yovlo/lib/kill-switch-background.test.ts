import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { Flag } from "@workspace/flags";

import {
  FLAGS_ALARM,
  FLAGS_EVERY_MINUTES,
  registerKillSwitches,
} from "./kill-switches";
import { MODES, storage } from "./storage";

// Settings here are written as the panel/background (extension pages).
vi.mock("./secrets", () => import("./secrets.fake"));

type AlarmListener = (alarm: { name: string }) => void;

/** The background wiring with a fake flag provider and fake alarms. */
const setup = (initial: Record<string, boolean | null>) => {
  const flags: Record<string, boolean | null> = { ...initial };
  const alarmListeners: AlarmListener[] = [];
  const changeListeners: (() => void)[] = [];
  const alarms = {
    create: vi.fn<(name: string, info: { periodInMinutes: number }) => void>(),
    onAlarm: {
      addListener: (listener: AlarmListener) => {
        alarmListeners.push(listener);
      },
    },
  };
  const reads = { count: 0 };
  registerKillSwitches({
    getBooleanFlag: (flag: string) => {
      reads.count += 1;
      return Promise.resolve(flags[flag] ?? null);
    },
    onFlagsChange: (listener: () => void) => {
      changeListeners.push(listener);
    },
    alarms,
  });
  return {
    alarms,
    flags,
    reads,
    tick: () => {
      for (const listener of alarmListeners) listener({ name: FLAGS_ALARM });
    },
    change: () => {
      for (const listener of changeListeners) listener();
    },
  };
};

const ON = {
  [Flag.YOVLO_AUTOMATION]: true,
  [Flag.YOVLO_AUTOMATION_REGION]: true,
  [Flag.YOVLO_PHOTO_OPENERS]: true,
};

describe("background kill switches", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    await storage.setSettings({ actions: MODES.autopilot, usePhotos: true });
  });

  it("re-reads the flags at least once a minute", () => {
    const { alarms } = setup(ON);

    expect(FLAGS_EVERY_MINUTES).toBeLessThanOrEqual(1);
    expect(alarms.create).toHaveBeenCalledWith(FLAGS_ALARM, {
      periodInMinutes: FLAGS_EVERY_MINUTES,
    });
  });

  it("stops automation and photo openers on the next tick after a flag goes off", async () => {
    const { flags, reads, tick } = setup(ON);
    // The startup read is done: only the alarm can pick up the change.
    await vi.waitFor(() => expect(reads.count).toBe(3));
    expect((await storage.getSettings()).actions).toEqual(MODES.autopilot);

    flags[Flag.YOVLO_AUTOMATION] = false;
    flags[Flag.YOVLO_PHOTO_OPENERS] = false;
    tick();

    await vi.waitFor(async () => {
      const settings = await storage.getSettings();
      expect(settings.actions.swipe).toBe("off");
      expect(settings.actions.chat).toBe("ask");
      expect(settings.usePhotos).toBe(false);
    });
  });

  it("applies a pushed flag change without waiting for the alarm", async () => {
    const { flags, reads, change } = setup(ON);
    await vi.waitFor(() => expect(reads.count).toBe(3));
    flags[Flag.YOVLO_AUTOMATION] = false;
    change();

    await vi.waitFor(async () =>
      expect((await storage.getKillSwitches()).automation).toBe(false),
    );
  });

  it("keeps an Off when the flag provider fails", async () => {
    await storage.setKillSwitches({ automation: false, photos: false });
    const { tick } = setup({});
    tick();

    await vi.waitFor(async () =>
      expect(await storage.getKillSwitches()).toEqual({
        automation: false,
        photos: false,
      }),
    );
  });
});
