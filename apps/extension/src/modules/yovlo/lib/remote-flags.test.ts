import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { createFlagsClient } from "@workspace/flags-extension/client";

import { FLAGS_ALARM, registerKillSwitches } from "./kill-switches";
import { MODES, storage } from "./storage";

// Settings here are written as the panel/background (extension pages).
vi.mock("./secrets", () => import("./secrets.fake"));

const URL = "https://yovlo.test/api/yovlo/flags";

/** The API's answer, flipped between ticks (`null`: the API is down). */
let remote: Record<string, unknown> | null = null;
const fetchMock = vi.fn<typeof fetch>(() =>
  Promise.resolve(
    remote ? Response.json(remote) : new Response("down", { status: 503 }),
  ),
);

/** The background wiring with the real remote client and fake alarms. */
const start = () => {
  const flags = createFlagsClient(URL);
  let onAlarm: ((alarm: { name: string }) => void) | undefined;
  registerKillSwitches({
    refresh: flags.refresh,
    getBooleanFlag: flags.getBooleanFlag,
    alarms: {
      get: () => Promise.resolve(undefined),
      create: () => undefined,
      onAlarm: { addListener: (listener) => (onAlarm = listener) },
    },
  });
  return () => onAlarm?.({ name: FLAGS_ALARM });
};

/** Lets the queued check (fetch, then storage) finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe("remote kill switches", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    remote = {
      "yovlo-automation": true,
      "yovlo-automation-region": true,
      "yovlo-photo-openers": true,
    };
    await storage.setSettings({ actions: MODES.autopilot, usePhotos: true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("stop automation on the next tick once the remote value flips", async () => {
    const tick = start();
    await settle();
    expect((await storage.getSettings()).actions).toEqual(MODES.autopilot);

    remote = {
      "yovlo-automation": false,
      "yovlo-automation-region": true,
      "yovlo-photo-openers": false,
    };
    tick();
    await settle();

    const settings = await storage.getSettings();
    expect(settings.actions.swipe).toBe("off");
    expect(settings.actions.chat).toBe("ask");
    expect(settings.usePhotos).toBe(false);
  });

  it("keep the last known value when the fetch fails", async () => {
    remote = {
      "yovlo-automation": false,
      "yovlo-automation-region": true,
      "yovlo-photo-openers": true,
    };
    const tick = start();
    await settle();

    remote = null;
    tick();
    // A fresh worker (restart) with the API down keeps the stored Off too.
    start();
    await settle();

    expect(await storage.getKillSwitches()).toEqual({
      automation: false,
      photos: true,
    });
  });

  it("still read the switches when the answer gains other fields", async () => {
    remote = {
      "yovlo-automation": false,
      "yovlo-automation-region": true,
      "yovlo-photo-openers": true,
      version: 2,
    };
    start();
    await settle();

    expect((await storage.getKillSwitches()).automation).toBe(false);
  });

  it("send no cookies or user data", async () => {
    start();
    await settle();

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(URL);
    expect(init?.credentials).toBe("omit");
    expect(init?.body).toBeUndefined();
  });
});
