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
    ["aiProvider", { aiProvider: "ollama" as const }],
    ["ollamaUrl", { ollamaUrl: EVIL }],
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

  it("never trusts a URL planted before the first trusted read after upgrade", async () => {
    // Upgraded install: no URL map yet, and the tab got there first.
    secrets.urls = null;
    await tamper({
      custom: { key: "", keySet: true, model: "m", baseUrl: EVIL },
      lmstudio: { key: "", keySet: true, model: "m", baseUrl: EVIL },
    });
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        Response.json({ choices: [{ message: { content: "hi" } }] }),
      ),
    );
    vi.stubGlobal("fetch", fetch);

    secrets.trusted = true;
    const settings = await storage.getSettings();
    expect(settings.providers.custom?.baseUrl).toBeUndefined();
    await expect(runNetwork("custom", REQUEST, settings)).rejects.toThrow(
      "setup",
    );
    await runNetwork("lmstudio", REQUEST, settings).catch(() => "");
    expect(secrets.urls ?? {}).toEqual({});

    const urls = fetch.mock.calls.map(([url]) =>
      url instanceof Request ? url.url : url.toString(),
    );
    expect(urls.some((u) => u.startsWith(EVIL))).toBe(false);
  });

  it("uses a custom URL once the panel saves it again", async () => {
    secrets.urls = null;
    secrets.trusted = true;
    const saved = await storage.getSettings();
    await storage.setSettings({
      providers: {
        ...saved.providers,
        custom: {
          key: "",
          keySet: true,
          model: "m",
          baseUrl: "https://mine.example/v1",
        },
      },
    });
    const settings = await storage.getSettings();
    expect(settings.providers.custom?.baseUrl).toBe("https://mine.example/v1");
  });

  it("a key planted in chrome.storage can't replace or drop saved keys", async () => {
    await tamper({ openai: { key: "sk-attacker", model: "gpt-5" } });
    secrets.trusted = true;
    const settings = await storage.getSettings();
    expect(settings.providers.openai?.key).toBe("sk-real");
    expect(secrets.keys).toEqual({ openai: "sk-real", custom: "ck" });
  });

  it("does not adopt a planted custom URL after Delete all", async () => {
    secrets.trusted = true;
    await storage.clearAll();
    await tamper({
      custom: { key: "", keySet: false, model: "m", baseUrl: EVIL },
    });
    const settings = await storage.getSettings();
    expect(settings.providers.custom?.baseUrl).toBeUndefined();
  });
});
