// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { checkDone } from "./checked.fake";
import { startAutoSwipe } from "./engine";
import { PLATFORMS } from "./platforms";
import { DEFAULT_SETTINGS, KEYS, storage } from "./storage";

import type { Platform } from "./platforms";
import type { Settings } from "./storage";

/** The DOM state the fake platform reads; tests flip it mid-run. */
const page = { hidden: false, likesGone: false, card: 0 };

const swipe = vi.fn<Platform["swipe"]>();

/** Tinder with its DOM reads stubbed: one fresh card per swipe. */
const platform: Platform = {
  ...PLATFORMS.tinder,
  isSwipePage: () => true,
  hasRecsCard: () => true,
  recsFingerprint: () => `card-${page.card}`,
  stackText: () => `Sam ${20 + page.card}`,
  recsProfileText: () => `Sam ${20 + page.card}`,
  cardIdentity: () => ({ name: "Sam", age: 20 + page.card }),
  readCardSignals: () => ({ verified: true, photos: 5 }),
  openCard: () => undefined,
  closeCard: () => undefined,
  nextPhoto: () => undefined,
  superLike: () => false,
  superLikesLeft: () => 0,
  likesGone: () => page.likesGone,
  swipe: (doc, direction) => {
    swipe(doc, direction);
    page.card += 1;
  },
};

const AUTO = { ...DEFAULT_SETTINGS.actions, swipe: "auto" as const };

/** As the panel saves them (the Tinder tab may not change `actions`). */
const saveSettings = async (patch: Partial<Settings>) =>
  browserStorage.setItem(`local:${KEYS.settings}`, {
    ...(await browserStorage.getItem<Settings>(`local:${KEYS.settings}`)),
    ...patch,
  });

const status = async () => (await storage.getAutoSwipe()).status;
/** Lets the loop run for `ms` of fake time. */
const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);
/** A storage write (merges wait a beat to settle) under fake timers. */
const write = async (pending: Promise<unknown>) => {
  await run(200);
  await pending;
};

describe("startAutoSwipe", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    Object.assign(page, { hidden: false, likesGone: false, card: 0 });
    swipe.mockReset();
    platform.closeCard = () => undefined;
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => page.hidden,
    });
    // Fixed pacing: no photo browsing, shortest delays.
    vi.spyOn(Math, "random").mockReturnValue(0);
    // Only the loop's clock: fake storage needs real microtasks.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    // Midday: no local midnight resets the daily count mid-test.
    vi.setSystemTime(new Date(2026, 5, 15, 12));
    await saveSettings({ actions: AUTO, autoSwipeCap: 50 });
    await storage.setAutoRegion(true);
  });

  afterEach(async () => {
    // Ends a loop a failed test left running, so the next test really runs.
    await saveSettings({
      actions: { ...AUTO, swipe: DEFAULT_SETTINGS.actions.swipe },
    });
    page.hidden = false;
    await run(10_000);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("stops at the daily cap", async () => {
    await saveSettings({ autoSwipeCap: 2 });
    const done = startAutoSwipe(platform);
    await run(60_000);
    await done;

    expect(swipe).toHaveBeenCalledTimes(2);
    expect(await status()).toBe("cap");
  });

  it.each(["no", "none"])(
    "never swipes where it is not offered (answer: %s)",
    async (answer) => {
      if (answer === "no") await storage.setAutoRegion(false);
      else await browserStorage.removeItem(`local:${KEYS.autoRegion}`);
      const done = startAutoSwipe(platform);
      await run(60_000);
      await done;

      expect(swipe).not.toHaveBeenCalled();
    },
  );

  it.each(["like", "pass", "superLike"])(
    "a no while the card is open stops the %s",
    async (action) => {
      const superLike = vi.fn<() => boolean>(() => true);
      Object.assign(platform, {
        superLike,
        superLikesLeft: () => (action === "superLike" ? 5 : 0),
      });
      await saveSettings({
        superLikes: 5,
        boundaries: action === "pass" ? ["Sam"] : [],
      });
      platform.closeCard = () => void storage.setAutoRegion(false);
      const done = startAutoSwipe(platform);
      await run(60_000);
      await done;
      Object.assign(platform, {
        superLike: () => false,
        superLikesLeft: () => 0,
      });

      expect(swipe).not.toHaveBeenCalled();
      expect(superLike).not.toHaveBeenCalled();
    },
  );

  it("stops mid-run when the country's answer turns to no", async () => {
    const done = startAutoSwipe(platform);
    await run(20_000);
    const before = swipe.mock.calls.length;
    expect(before).toBeGreaterThan(0);
    await storage.setAutoRegion(false);
    await run(60_000);
    await done;

    expect(swipe).toHaveBeenCalledTimes(before);
  });

  it("does not swipe once today's cap is already used", async () => {
    await saveSettings({ autoSwipeCap: 1 });
    await storage.logActivity("like", "Ana, 24", "auto");

    await write(startAutoSwipe(platform));

    expect(swipe).not.toHaveBeenCalled();
    expect(await status()).toBe("cap");
  });

  it("waits on a hidden tab, then carries on when it is visible", async () => {
    page.hidden = true;
    await saveSettings({ autoSwipeCap: 1 });
    const done = startAutoSwipe(platform);
    await run(20_000);

    expect(swipe).not.toHaveBeenCalled();
    expect(await status()).toBe("paused");

    page.hidden = false;
    await run(60_000);
    await done;
    expect(swipe).toHaveBeenCalledTimes(1);
  });

  it("waits while paused, and stops when swiping is turned off", async () => {
    await write(storage.setAutomation({ paused: true }));
    const done = startAutoSwipe(platform);
    await run(20_000);

    expect(swipe).not.toHaveBeenCalled();
    expect(await status()).toBe("paused");

    await saveSettings({
      actions: { ...AUTO, swipe: DEFAULT_SETTINGS.actions.swipe },
    });
    await run(5_000);
    await done;
    expect(swipe).not.toHaveBeenCalled();
    expect(await status()).toBe("idle");
  });

  it("never swipes when paused between reading the card and acting", async () => {
    await saveSettings({ autoSwipeCap: 1 });
    platform.closeCard = () => void storage.setAutomation({ paused: true });
    const done = startAutoSwipe(platform);
    await run(20_000);

    expect(swipe).not.toHaveBeenCalled();
    expect(await status()).toBe("paused");

    platform.closeCard = () => undefined;
    await write(storage.setAutomation({ paused: false }));
    // Nothing until a check that started after Resume is done.
    await run(60_000);
    await done;
    expect(swipe).not.toHaveBeenCalled();
    await write(checkDone());
    // As the Tinder tab's watchdog does.
    const again = startAutoSwipe(platform);
    await run(60_000);
    await again;
    expect(swipe).toHaveBeenCalledTimes(1);
  });

  it("stops when the likes run out and resumes once they are back", async () => {
    let likedAt = 0;
    swipe.mockImplementation(() => {
      likedAt = Date.now();
      page.likesGone = true;
    });
    const done = startAutoSwipe(platform);
    await run(20_000);
    await done;

    const out = await storage.getAutoSwipe();
    expect(swipe).toHaveBeenCalledTimes(1);
    expect(out.status).toBe("outOfLikes");
    // Checked 900 ms after the like; waits Tinder's refill time from then.
    expect(out.likesOutUntil).toBe(likedAt + 900 + platform.likesBackAfter);
    // The like the paywall stopped is not logged.
    expect(await storage.getActivity()).toEqual([]);

    // Still out: a restart does nothing.
    page.likesGone = false;
    swipe.mockReset();
    await write(startAutoSwipe(platform));
    expect(swipe).not.toHaveBeenCalled();
    expect(await status()).toBe("outOfLikes");

    // Likes are back: swiping resumes.
    vi.setSystemTime((out.likesOutUntil ?? 0) + 1);
    // The background asked again meanwhile.
    await storage.setAutoRegion(true);
    await saveSettings({ autoSwipeCap: 1 });
    const again = startAutoSwipe(platform);
    await run(60_000);
    await again;
    expect(swipe).toHaveBeenCalledTimes(1);
    expect(await status()).toBe("cap");
  });
});
