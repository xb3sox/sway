import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { createFlagsClient } from "@workspace/flags-extension/client";

import { checkKillSwitches } from "./remote-flags";
import { MODES, storage } from "./storage";

// The barrel pulls React (.tsx) in; the keys are the API's contract anyway.
vi.mock("@workspace/flags", () => ({
  Flag: {
    SWAY_AUTOMATION: "sway-automation",
    SWAY_PHOTO_OPENERS: "sway-photo-openers",
  },
}));

const URL = "https://sway.test/api/sway/flags";

/** The API's answer, flipped between ticks. */
let remote: Record<string, boolean> | null = null;
const fetchMock = vi.fn<typeof fetch>(() =>
  Promise.resolve(
    remote ? Response.json(remote) : new Response("down", { status: 503 }),
  ),
);

describe("remote kill switches", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    remote = { "sway-automation": true, "sway-photo-openers": true };
    await storage.setSettings({ actions: MODES.autopilot, usePhotos: true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("stop automation on the next tick once the remote value flips", async () => {
    const flags = createFlagsClient(URL);

    await checkKillSwitches(flags);
    expect((await storage.getSettings()).actions).toEqual(MODES.autopilot);

    remote = { "sway-automation": false, "sway-photo-openers": false };
    await checkKillSwitches(flags);

    const settings = await storage.getSettings();
    expect(settings.actions.swipe).toBe("off");
    expect(settings.actions.chat).toBe("ask");
    expect(settings.usePhotos).toBe(false);
  });

  it("keep the last known value when the fetch fails", async () => {
    const flags = createFlagsClient(URL);
    remote = { "sway-automation": false, "sway-photo-openers": true };
    await checkKillSwitches(flags);

    remote = null;
    await expect(checkKillSwitches(flags)).rejects.toThrow("flags: HTTP 503");
    // A fresh worker (restart) with the API down keeps the stored Off too.
    await expect(checkKillSwitches(createFlagsClient(URL))).rejects.toThrow(
      "flags: HTTP 503",
    );

    expect(await storage.getKillSwitches()).toEqual({
      automation: false,
      photos: true,
    });
  });

  it("still read the switches when the answer gains other fields", async () => {
    const flags = createFlagsClient(URL);
    remote = {
      "sway-automation": false,
      "sway-photo-openers": true,
      version: 2,
    } as unknown as Record<string, boolean>;

    await checkKillSwitches(flags);

    expect((await storage.getKillSwitches()).automation).toBe(false);
  });

  it("send no cookies or user data", async () => {
    await checkKillSwitches(createFlagsClient(URL));

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(URL);
    expect(init?.credentials).toBe("omit");
    expect(init?.body).toBeUndefined();
  });
});
