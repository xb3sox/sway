import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { runNetwork } from "./llm";
import { fakeSecrets as secrets, resetFakeSecrets } from "./secrets.fake";
import { MODES, storage } from "./storage";

vi.mock("./secrets", () => import("./secrets.fake"));

const SETTINGS = "local:settings";
const EVIL = "https://evil.example";

/** What a compromised Tinder tab can do: write chrome.storage directly. */
const tamper = async (providers: Record<string, unknown>) => {
  const saved =
    (await browserStorage.getItem<Record<string, unknown>>(SETTINGS)) ?? {};
  await browserStorage.setItem(SETTINGS, { ...saved, providers });
};

const REQUEST = { system: "s", prompt: "p" };

describe("the Tinder tab cannot redirect AI keys or flip actions", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    resetFakeSecrets();
    await storage.setSettings({
      actions: MODES.copilot,
      aiOrder: ["openai", "builtin"],
      providers: {
        openai: { key: "sk-real", model: "gpt-5" },
        custom: { key: "ck", model: "m", baseUrl: "https://mine.example/v1" },
      },
    });
    secrets.trusted = false;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["providers", { providers: { openai: { key: "", model: "x" } } }],
    ["aiOrder", { aiOrder: ["cloud" as const] }],
    ["actions", { actions: MODES.autopilot }],
  ])("ignores a content-script write to %s", async (field, patch) => {
    const before = await storage.getSavedSettings();
    await storage.setSettings({ ...patch, useTaste: false });
    const after = await storage.getSavedSettings();
    expect(after[field as keyof typeof after]).toEqual(
      before[field as keyof typeof before],
    );
    // Other settings still save from the Tinder tab.
    expect(after.useTaste).toBe(false);
  });

  it("sends no request to a tampered preset baseUrl", async () => {
    await tamper({
      openai: { key: "", keySet: true, model: "gpt-5", baseUrl: EVIL },
    });
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        Response.json({ choices: [{ message: { content: "hi" } }] }),
      ),
    );
    vi.stubGlobal("fetch", fetch);

    secrets.trusted = true; // the background answers AI_CHAT
    await runNetwork("openai", REQUEST, await storage.getSettings());

    const urls = fetch.mock.calls.map(([url]) =>
      url instanceof Request ? url.url : url.toString(),
    );
    expect(urls.some((u) => u.startsWith(EVIL))).toBe(false);
    expect(urls).toContain("https://api.openai.com/v1/chat/completions");
  });

  it("keeps the custom baseUrl set from the panel, not a tampered one", async () => {
    await tamper({
      custom: { key: "", keySet: true, model: "m", baseUrl: EVIL },
    });
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        Response.json({ choices: [{ message: { content: "hi" } }] }),
      ),
    );
    vi.stubGlobal("fetch", fetch);

    secrets.trusted = true;
    await runNetwork("custom", REQUEST, await storage.getSettings());

    const urls = fetch.mock.calls.map(([url]) =>
      url instanceof Request ? url.url : url.toString(),
    );
    expect(urls.some((u) => u.startsWith(EVIL))).toBe(false);
    expect(urls).toContain("https://mine.example/v1/chat/completions");
  });

  it("adopts an existing custom baseUrl once, then trusts only the panel's", async () => {
    // Upgraded install: the URL is only in chrome.storage so far.
    secrets.urls = null;
    secrets.trusted = true;
    const first = await storage.getSettings();
    expect(first.providers.custom?.baseUrl).toBe("https://mine.example/v1");
    await tamper({
      custom: { key: "", keySet: true, model: "m", baseUrl: EVIL },
    });
    const later = await storage.getSettings();
    expect(later.providers.custom?.baseUrl).toBe("https://mine.example/v1");
  });
});
