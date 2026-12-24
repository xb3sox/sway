import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { createFlagsClient } from "@workspace/flags-extension/client";

import { FLAGS_ALARM, registerKillSwitches } from "./kill-switches";
import { KEYS, MODES, storage } from "./storage";

import type { Settings } from "./storage";

// Settings here are written as the panel/background (extension pages).
vi.mock("./secrets", () => import("./secrets.fake"));

const MINUTE = 60_000;
type Reply = "yes" | "no" | "stop" | "fails" | "hangs";
let reply: Reply = "yes";
/** Requests still waiting; `answer()` lets them through. */
let waiting: (() => void)[] = [];

const body = () => ({
  "yovlo-automation": reply === "yes",
  "yovlo-automation-region": reply !== "no",
  "yovlo-photo-openers": reply !== "stop",
});
const fetchMock = vi.fn<typeof fetch>((_, init) => {
  if (reply === "fails") return Promise.reject(new TypeError("offline"));
  if (reply !== "hangs") return Promise.resolve(Response.json(body()));
  return new Promise((resolve, reject) => {
    waiting.push(() => resolve(Response.json(body())));
    init?.signal?.addEventListener("abort", () =>
      reject(new DOMException("timeout", "TimeoutError")),
    );
  });
});

/** One start of the background; `stop` is Chrome ending it. */
const start = () => {
  const client = createFlagsClient("https://yovlo.test/api/yovlo/flags");
  let isStopped = false;
  let onAlarm: ((alarm: { name: string }) => void) | undefined;
  registerKillSwitches({
    refresh: async () => {
      if (isStopped) return new Promise<void>(() => undefined);
      await client.refresh();
      // Ended meanwhile: nothing after this line runs.
      if (isStopped) await new Promise<void>(() => undefined);
    },
    getBooleanFlag: client.getBooleanFlag,
    alarms: {
      get: () => Promise.resolve(undefined),
      create: () => undefined,
      onAlarm: { addListener: (listener) => (onAlarm = listener) },
    },
  });
  return {
    stop: () => {
      isStopped = true;
    },
    alarm: async () => {
      onAlarm?.({ name: FLAGS_ALARM });
      await settle();
    },
  };
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));
const runs = async () => {
  const { actions, usePhotos } = await storage.getSettings();
  return { chat: actions.chat, swipe: actions.swipe, usePhotos };
};
const turnOn = () =>
  storage.setSettings({ actions: MODES.autopilot, usePhotos: true });
const NOTHING = { chat: "ask", swipe: "off", usePhotos: false };
const ALL = { chat: "auto", swipe: "auto", usePhotos: true };

describe("turning something automatic on waits for a new answer", () => {
  beforeEach(async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    fakeBrowser.reset();
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    waiting = [];
    reply = "yes";
    await storage.setSettings({ actions: MODES.copilot, usePhotos: false });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  /** An idle panel with a stored yes from 14 minutes ago. */
  const idle = async () => {
    const background = start();
    await settle();
    expect(await storage.getAutoRegion()).toMatchObject({ allowed: true });
    vi.setSystemTime(Date.now() + 14 * MINUTE);
    return background;
  };
  it("runs once the new answer is in", async () => {
    await idle();
    await turnOn();
    await settle();
    expect(await runs()).toEqual(ALL);
  });

  it.each([
    ["Autopilot", { actions: MODES.autopilot }],
    ["one action", { actions: { ...MODES.copilot, chat: "auto" as const } }],
    ["photo openers", { usePhotos: true }],
  ])("%s waits while the check hangs", async (_, on: Partial<Settings>) => {
    await idle();
    reply = "hangs";
    await storage.setSettings(on);
    // Closed from the very first read, before the background woke.
    expect(await runs()).toEqual(NOTHING);
    await settle();
    expect(await runs()).toEqual(NOTHING);
    // The user's choice is kept, and no country answer was made up.
    expect(await storage.getSavedSettings()).toMatchObject(on);
    expect(await storage.getAutoRegion()).toMatchObject({ allowed: true });

    reply = "yes";
    waiting.forEach((answer) => answer());
    await settle();
    const { actions, usePhotos } = await storage.getSettings();
    expect({ actions, usePhotos }).toMatchObject(on);
  });

  it("a failed check keeps it waiting until one gets through", async () => {
    const { alarm } = await idle();
    reply = "fails";
    await turnOn();
    await settle();
    expect(await runs()).toEqual(NOTHING);
    await alarm();
    expect(await runs()).toEqual(NOTHING);
    reply = "yes";
    await alarm();
    expect(await runs()).toEqual(ALL);
  });

  it.each(["no", "stop"] as const)(
    "never runs a moment when the new answer is %s",
    async (next) => {
      await idle();
      reply = next;
      await storage.setSettings({ actions: MODES.autopilot });
      expect(await runs()).toEqual(NOTHING);
      await settle();
      expect(await runs()).toEqual(NOTHING);
    },
  );

  it("still waits after the background restarts mid-check", async () => {
    const { stop } = await idle();
    reply = "hangs";
    await turnOn();
    await settle();
    stop();
    reply = "yes";
    waiting.forEach((answer) => answer());
    await settle();
    expect(await runs()).toEqual(NOTHING);

    reply = "fails";
    const next = start();
    await settle();
    expect(await runs()).toEqual(NOTHING);
    reply = "yes";
    await next.alarm();
    expect(await runs()).toEqual(ALL);
  });

  it("an answer asked for before the tap doesn't count", async () => {
    const { alarm } = await idle();
    reply = "hangs";
    void alarm();
    await settle();
    expect(waiting).toHaveLength(1);
    await turnOn();
    await settle();
    reply = "yes";
    const [early] = waiting;
    reply = "yes";
    early?.();
    reply = "hangs"; // the check the tap asked for
    await settle();
    expect(waiting).toHaveLength(2);
    expect(await runs()).toEqual(NOTHING);
    reply = "yes";
    waiting[1]?.();
    await settle();
    expect(await runs()).toEqual(ALL);
  });

  it("two windows: off and on again waits for its own check", async () => {
    await idle();
    await turnOn();
    await settle();
    reply = "hangs";
    await Promise.all([
      storage.setSettings({ actions: MODES.copilot }),
      storage.setSettings({ actions: MODES.autopilot }),
      storage.setSettings({ autoSwipeCap: 25 }),
    ]);
    await settle();
    expect(await runs()).toEqual({ ...NOTHING, usePhotos: true });
    expect((await storage.getSavedSettings()).actions).toEqual(MODES.autopilot);
  });

  it("Resume after a Pause waits, and Pause alone changes nothing", async () => {
    await idle();
    await turnOn();
    await settle();
    reply = "fails";
    await storage.setAutomation({ paused: true });
    expect((await runs()).chat).toBe("auto");
    const asked = fetchMock.mock.calls.length;
    await storage.setAutomation({ paused: false });
    expect((await runs()).chat).toBe("ask");
    await settle();
    expect(fetchMock.mock.calls.length).toBeGreaterThan(asked);
    expect((await runs()).chat).toBe("ask");
  });

  it("what already ran rides out an outage, and other edits don't stop it", async () => {
    const { alarm } = await idle();
    await storage.setSettings({ actions: MODES.autopilot });
    await settle();
    reply = "fails";
    vi.setSystemTime(Date.now() + 30 * MINUTE);
    await alarm();
    await storage.setSettings({ autoSwipeCap: 25 });
    // Photo openers wait; the Autopilot that was already checked doesn't.
    await storage.setSettings({ usePhotos: true });
    await settle();
    expect(await runs()).toEqual({ ...ALL, usePhotos: false });
    vi.setSystemTime(Date.now() + 31 * MINUTE);
    expect(await runs()).toEqual(NOTHING);
  });

  it("an update doesn't stop someone who already had Autopilot on", async () => {
    // As the version before saved it: no mark at all.
    await browserStorage.setItem(`local:${KEYS.settings}`, {
      ...(await browserStorage.getItem<Settings>(`local:${KEYS.settings}`)),
      actions: MODES.autopilot,
    });
    const { setGuarded } = await import("./secrets");
    await setGuarded({ actions: MODES.autopilot });
    await storage.setAutoRegion(true);
    reply = "fails";
    start();
    await settle();
    expect((await runs()).chat).toBe("auto");
  });

  it("a hung check gives up, so later ones still run", async () => {
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => {
      const stop = new AbortController();
      setTimeout(() => stop.abort(), 50);
      return stop.signal;
    });
    reply = "hangs";
    const { alarm } = start();
    await settle();
    reply = "yes";
    await alarm();
    expect(await storage.getAutoRegion()).toMatchObject({ allowed: true });
    vi.restoreAllMocks();
  });

  it("Delete all data asks again at once", async () => {
    await idle();
    await storage.clearAll();
    await settle();
    expect(await storage.getAutoRegion()).toMatchObject({ allowed: true });
  });
});
