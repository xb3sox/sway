import { beforeEach, describe, expect, it } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { applyKillSwitches, killSwitchPatch } from "./kill-switch";
import { MODES, storage } from "./storage";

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

describe("applyKillSwitches", () => {
  beforeEach(() => fakeBrowser.reset());

  it("writes the switched-off flags into the saved settings", async () => {
    await storage.setSettings({ actions: MODES.autopilot, usePhotos: true });

    await applyKillSwitches({ automation: false, photos: false });

    const settings = await storage.getSettings();
    expect(settings.actions.swipe).toBe("off");
    expect(settings.actions.chat).toBe("ask");
    expect(settings.usePhotos).toBe(false);
  });

  it("writes nothing when the flags are on", async () => {
    await storage.setSettings({ actions: MODES.autopilot, usePhotos: true });

    expect(await applyKillSwitches(ON)).toBeNull();
    expect((await storage.getSettings()).actions).toEqual(MODES.autopilot);
  });
});
