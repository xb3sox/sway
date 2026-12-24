import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { createFlagsClient } from "@workspace/flags-extension/client";

import { checkDone } from "./checked.fake";
import { FLAGS_ALARM, registerKillSwitches } from "./kill-switches";
import { KEYS, MODES, REGION_TRUST_MS, storage } from "./storage";

// Settings here are written as the panel/background (extension pages).
vi.mock("./secrets", () => import("./secrets.fake"));

const MINUTE = 60_000;
const answer = (allowed: boolean) => ({
  "yovlo-automation": allowed,
  "yovlo-automation-region": allowed,
  "yovlo-photo-openers": true,
});

/** The API's answer (`null`: the API is down). */
let remote: Record<string, unknown> | null = null;
const fetchMock = vi.fn<typeof fetch>(() =>
  remote
    ? Promise.resolve(Response.json(remote))
    : Promise.reject(new TypeError("Failed to fetch")),
);

/** The background's real wiring; the returned function is one alarm. */
const start = () => {
  const flags = createFlagsClient("https://yovlo.test/api/yovlo/flags");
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
  return async (after = 0) => {
    vi.setSystemTime(Date.now() + after);
    onAlarm?.({ name: FLAGS_ALARM });
    await settle();
  };
};
/** Lets the queued check (fetch, then storage) finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const applied = async () => (await storage.getSettings()).actions;

describe("automatic actions by country", () => {
  beforeEach(async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    fakeBrowser.reset();
    vi.stubGlobal("fetch", fetchMock);
    remote = null;
    await storage.setSettings({ actions: MODES.autopilot });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("runs nothing by itself before the first answer", async () => {
    expect(await applied()).toEqual(MODES.copilot);
    start();
    await settle();
    expect(await applied()).toEqual(MODES.copilot);
    // The user's own choice is not touched.
    expect((await storage.getSavedSettings()).actions).toEqual(MODES.autopilot);
  });

  it("runs nothing by itself where the server says no", async () => {
    remote = answer(false);
    start();
    await settle();
    expect(await applied()).toEqual(MODES.copilot);
  });

  it("the region answer alone is enough to stop", async () => {
    await storage.setKillSwitches({ automation: true, photos: true });
    await checkDone();
    await storage.setAutoRegion(true);
    expect(await applied()).toEqual(MODES.autopilot);
    await storage.setAutoRegion(false);
    expect(await applied()).toEqual(MODES.copilot);
  });

  it("an older server without the answer counts as no", async () => {
    remote = { "yovlo-automation": true, "yovlo-photo-openers": true };
    start();
    await settle();
    expect(await applied()).toEqual(MODES.copilot);
  });

  it("a short network error switches nobody off, a long one does", async () => {
    remote = answer(true);
    const alarm = start();
    await settle();
    expect(await applied()).toEqual(MODES.autopilot);

    remote = null;
    await alarm(30 * MINUTE);
    expect(await applied()).toEqual(MODES.autopilot);
    await alarm(31 * MINUTE);
    expect(await applied()).toEqual(MODES.copilot);

    // Back online: no tap needed.
    remote = answer(true);
    await alarm(MINUTE);
    expect(await applied()).toEqual(MODES.autopilot);
  });

  it("stays on while the server keeps saying yes, without a save a minute", async () => {
    remote = answer(true);
    const alarm = start();
    await settle();
    const saves = vi.fn<() => void>();
    const unwatch = browserStorage.watch(`local:${KEYS.autoRegion}`, saves);
    for (let i = 0; i < 90; i += 1) await alarm(MINUTE);
    unwatch();
    expect(await applied()).toEqual(MODES.autopilot);
    expect(saves.mock.calls.length).toBeLessThanOrEqual(9);
  });

  it("stops on the next answer after travelling in, and starts again after", async () => {
    remote = answer(true);
    const alarm = start();
    await settle();
    remote = answer(false);
    await alarm(MINUTE);
    expect(await applied()).toEqual(MODES.copilot);
    remote = answer(true);
    await alarm(MINUTE);
    expect(await applied()).toEqual(MODES.autopilot);
  });

  it("does not trust an answer from the future (clock set back)", async () => {
    await checkDone();
    await storage.setAutoRegion(true);
    expect(await applied()).toEqual(MODES.autopilot);
    vi.setSystemTime(Date.now() - 2 * REGION_TRUST_MS);
    expect(await applied()).toEqual(MODES.copilot);
  });
});
