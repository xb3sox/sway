import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { draftFor, generateInsight } from "./ai";
import { autoDraftTick } from "./auto-draft";
import { checkDone } from "./checked.fake";
import { MODES, normalizeSettings, storage } from "./storage";

import type * as Ai from "./ai";
import type { Actions, Conversation } from "./storage";

// Settings here are written as the panel/background (extension pages).
vi.mock("./secrets", () => import("./secrets.fake"));
vi.mock("./ai", () => ({
  draftFor: vi.fn<typeof Ai.draftFor>(async () => ({ text: "" })),
  generateInsight: vi.fn<typeof Ai.generateInsight>(async () => ({
    error: "noAi",
  })),
}));

const ALL_OFF: Actions = {
  swipe: "off",
  chat: "off",
  followUp: "off",
  askOut: "off",
};

const chat: Conversation = {
  matchId: "m1",
  name: "Sam",
  messages: [{ role: "them", content: "Hey, how are you?" }],
  updatedAt: Date.now(),
};

describe("every action off", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.clearAllMocks();
    vi.stubGlobal("document", { hidden: false });
  });

  it("stays off when saved and read again", async () => {
    await storage.setSettings({ actions: { ...ALL_OFF, askOut: "ask" } });
    await storage.setSettings({ actions: ALL_OFF });

    const saved = await storage.getSavedSettings();
    expect(saved.actions).toEqual(ALL_OFF);
    // The panel reads settings through this too.
    expect(normalizeSettings(saved).actions).toEqual(ALL_OFF);
    expect((await storage.getSettings()).actions).toEqual(ALL_OFF);
  });

  it("sends nothing to the AI by itself", async () => {
    await storage.updateConversations(() => [chat]);

    await storage.setSettings({ actions: ALL_OFF });
    await autoDraftTick();
    expect(generateInsight).not.toHaveBeenCalled();
    expect(draftFor).not.toHaveBeenCalled();

    // The same chat is read once an action is on again.
    await storage.setSettings({ actions: MODES.copilot });
    await autoDraftTick();
    expect(generateInsight).toHaveBeenCalledOnce();
  });

  it("stops a pass that is already running", async () => {
    await storage.setSettings({ actions: MODES.copilot });
    await storage.updateConversations(() => [chat, { ...chat, matchId: "m2" }]);
    vi.mocked(generateInsight).mockImplementationOnce(async () => {
      await storage.setSettings({ actions: ALL_OFF });
      return { error: "unreadable" };
    });

    await autoDraftTick();

    expect(generateInsight).toHaveBeenCalledOnce();
    expect(draftFor).not.toHaveBeenCalled();
  });

  it("sends no match photos to the AI by itself", async () => {
    const { prefetchPhotoNotes } = await vi.importActual<typeof Ai>("./ai");
    const load = vi.fn<typeof fetch>(async () => {
      throw new Error("offline");
    });
    vi.stubGlobal("fetch", load);
    vi.stubGlobal("location", { protocol: "chrome-extension:" });
    const match = { ...chat, photo: "https://images-ssl.gotndr1.com/a.jpg" };

    await storage.setSettings({ actions: ALL_OFF, usePhotos: true });
    await checkDone();
    await prefetchPhotoNotes([match]);
    expect(load).not.toHaveBeenCalledWith(match.photo, expect.anything());

    await storage.setSettings({ actions: MODES.copilot });
    await prefetchPhotoNotes([match]);
    expect(load).toHaveBeenCalledWith(match.photo, expect.anything());
  });
});
