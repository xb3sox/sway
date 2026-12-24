import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { checkDone } from "./checked.fake";
import { MODES, killSwitchPatch, storage } from "./storage";

// Settings here are written as the panel/background (extension pages).
vi.mock("./secrets", () => import("./secrets.fake"));

const ON = { automation: true, photos: true };

describe("killSwitchPatch", () => {
  it("changes nothing while both flags are on", () => {
    expect(
      killSwitchPatch({ actions: MODES.autopilot, usePhotos: true }, ON),
    ).toBeNull();
  });

  it("turns every auto action off or into ask when automation is off", () => {
    expect(
      killSwitchPatch(
        { actions: MODES.autopilot, usePhotos: false },
        { ...ON, automation: false },
      ),
    ).toEqual({
      actions: { swipe: "off", chat: "ask", followUp: "ask", askOut: "ask" },
    });
  });

  it("leaves Copilot alone when automation is off (nothing is auto)", () => {
    expect(
      killSwitchPatch(
        { actions: MODES.copilot, usePhotos: false },
        { ...ON, automation: false },
      ),
    ).toBeNull();
  });

  it("turns photo openers off when the photo flag is off", () => {
    expect(
      killSwitchPatch(
        { actions: MODES.copilot, usePhotos: true },
        { ...ON, photos: false },
      ),
    ).toEqual({ usePhotos: false });
  });
});

describe("stored kill switches", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    await storage.setAutoRegion(true);
  });

  it("apply to every settings read, without touching the saved ones", async () => {
    await storage.setSettings({ actions: MODES.autopilot, usePhotos: true });
    await checkDone();

    await storage.setKillSwitches({ automation: false, photos: false });

    const settings = await storage.getSettings();
    expect(settings.actions.swipe).toBe("off");
    expect(settings.actions.chat).toBe("ask");
    expect(settings.usePhotos).toBe(false);
    // The user's choice comes back once the flags are on again.
    expect((await storage.getSavedSettings()).actions).toEqual(MODES.autopilot);
  });

  it("still apply to a settings write made after the flag went off", async () => {
    await storage.setKillSwitches({ automation: false, photos: true });

    await storage.setSettings({ actions: MODES.autopilot });
    await checkDone();

    expect((await storage.getSettings()).actions.swipe).toBe("off");
  });

  it("keep a newer Off when automation is off (no stale whole-actions write)", async () => {
    await storage.setKillSwitches({ automation: false, photos: true });
    await storage.setSettings({
      actions: { ...MODES.autopilot, chat: "off" },
    });
    await checkDone();

    expect((await storage.getSettings()).actions.chat).toBe("off");
  });

  it("change nothing while the flags are on", async () => {
    await storage.setSettings({ actions: MODES.autopilot, usePhotos: true });
    await checkDone();
    await storage.setKillSwitches(ON);

    const settings = await storage.getSettings();
    expect(settings.actions).toEqual(MODES.autopilot);
    expect(settings.usePhotos).toBe(true);
  });
});
