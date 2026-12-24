import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { Flag } from "@workspace/flags";

import {
  FLAGS_ALARM,
  FLAGS_EVERY_MINUTES,
  registerKillSwitches,
} from "./kill-switches";
import { KEYS, MODES, storage } from "./storage";

// Settings here are written as the panel/background (extension pages).
vi.mock("./secrets", () => import("./secrets.fake"));

type AlarmListener = (alarm: { name: string }) => void;

/** The background wiring with a fake flag provider and fake alarms. */
const setup = (
  initial: Record<string, boolean | null>,
  /** The alarm Chrome kept from before this background start. */
  kept?: number,
) => {
  let period = kept;
  const flags: Record<string, boolean | null> = { ...initial };
  const alarmListeners: AlarmListener[] = [];
  const changeListeners: (() => void)[] = [];
  const alarms = {
    get: () =>
      Promise.resolve(
        period === undefined ? undefined : { periodInMinutes: period },
      ),
    create: vi.fn<(name: string, info: { periodInMinutes: number }) => void>(
      (_, info) => (period = info.periodInMinutes),
    ),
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

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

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

  it.each([
    ["Autopilot", { actions: MODES.autopilot, usePhotos: false }],
    [
      "one automatic action",
      { actions: { ...MODES.copilot, chat: "auto" as const } },
    ],
    // Also behind drafts the user asks for: same quick stop.
    ["photo openers", { actions: MODES.copilot, usePhotos: true }],
  ])("re-reads the flags every minute with %s on", async (_, settings) => {
    await storage.setSettings({ usePhotos: false, ...settings });
    const { alarms, reads } = setup(ON, 15);
    await vi.waitFor(() => expect(reads.count).toBe(3));

    expect(FLAGS_EVERY_MINUTES).toBeLessThanOrEqual(1);
    expect(alarms.create).toHaveBeenLastCalledWith(FLAGS_ALARM, {
      periodInMinutes: FLAGS_EVERY_MINUTES,
    });
  });

  describe("with nothing automatic and photo openers off", () => {
    beforeEach(() =>
      storage.setSettings({ actions: MODES.copilot, usePhotos: false }),
    );

    it("asks every 15 minutes, however often the background wakes", async () => {
      const first = setup(ON);
      await vi.waitFor(() => expect(first.reads.count).toBe(3));
      expect(first.alarms.create).toHaveBeenLastCalledWith(FLAGS_ALARM, {
        periodInMinutes: 15,
      });

      const woken = setup(ON, 15);
      await settle();
      expect(woken.reads.count).toBe(0);
      // Set again, the alarm would start over and might never ring.
      expect(woken.alarms.create).not.toHaveBeenCalled();
      woken.tick();
      await vi.waitFor(() => expect(woken.reads.count).toBe(3));
    });

    it("asks again at the next start when a check was cut short", async () => {
      // The background can stop between two writes.
      const cut = vi
        .spyOn(storage, "setKillSwitches")
        .mockRejectedValueOnce(new Error("stopped"));
      const first = setup(ON);
      await vi.waitFor(() => expect(cut).toHaveBeenCalled());
      await settle();
      expect(first.reads.count).toBe(3);

      const next = setup(ON, 15);
      await vi.waitFor(() => expect(next.reads.count).toBe(3));
    });

    it("asks at the start when the last check is 15 minutes old", async () => {
      await storage.setFlagsCheckedAt(Date.now() - 15 * 60_000);
      const { reads } = setup(ON, 15);
      await vi.waitFor(() => expect(reads.count).toBe(3));
    });

    it.each([
      ["Autopilot", { actions: MODES.autopilot }],
      ["photo openers", { usePhotos: true }],
    ])(
      "asks at once when %s is turned on, then every minute",
      async (_, on) => {
        const { alarms, reads } = setup(ON);
        await vi.waitFor(() => expect(reads.count).toBe(3));
        await storage.setSettings(on);
        await vi.waitFor(() => expect(reads.count).toBe(6));
        expect(alarms.create).toHaveBeenLastCalledWith(FLAGS_ALARM, {
          periodInMinutes: FLAGS_EVERY_MINUTES,
        });

        // Off again: back to 15, without a check.
        await storage.setSettings({ actions: MODES.copilot, usePhotos: false });
        await vi.waitFor(() =>
          expect(alarms.create).toHaveBeenLastCalledWith(FLAGS_ALARM, {
            periodInMinutes: 15,
          }),
        );
        expect(reads.count).toBe(6);
      },
    );

    it("another setting changes nothing", async () => {
      const { alarms, reads } = setup(ON);
      await vi.waitFor(() => expect(reads.count).toBe(3));
      await storage.setSettings({ autoSwipeCap: 25 });
      await settle();
      expect(reads.count).toBe(3);
      expect(alarms.create).toHaveBeenCalledTimes(1);
    });
  });

  it.each([Flag.YOVLO_AUTOMATION, Flag.YOVLO_AUTOMATION_REGION])(
    "%s off closes Autopilot's open window, not the user's Send",
    async (flag) => {
      const outbox = { id: "1", matchId: "a", text: "hi", at: Date.now() };
      await browserStorage.setItem(`local:${KEYS.outbox}`, outbox);
      const { flags, reads, tick } = setup(ON);
      await vi.waitFor(() => expect(reads.count).toBe(3));
      await storage.setAutoHold({ matchId: "b", text: "yo", at: Date.now() });
      tick();
      await vi.waitFor(() => expect(reads.count).toBe(6));
      await settle();
      expect(await storage.getAutoHold()).not.toBeNull();

      flags[flag] = false;
      tick();
      await vi.waitFor(async () =>
        expect(await storage.getAutoHold()).toBeNull(),
      );
      expect(await storage.getOutbox()).toEqual(outbox);
    },
  );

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
