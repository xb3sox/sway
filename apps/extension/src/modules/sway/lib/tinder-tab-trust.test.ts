import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { runNetwork } from "./llm";
import { fakeSecrets as secrets, resetFakeSecrets } from "./secrets.fake";
import { MODES, storage } from "./storage";

vi.mock("./secrets", () => import("./secrets.fake"));

/** The Tinder tab's settings message, answered by the background (trusted). */
const fromTab = { id: browser.runtime.id, tab: { id: 7 } };
const relayed = vi.hoisted(() => ({ calls: 0 }));
vi.mock("~/lib/messaging", async (original) => ({
  ...(await original<typeof import("~/lib/messaging")>()),
  sendMessage: async (_type: string, data: unknown) => {
    relayed.calls++;
    const { applyContentSettings } = await import("./settings-relay");
    const tab = secrets.trusted;
    secrets.trusted = true;
    try {
      return await applyContentSettings(data, fromTab);
    } finally {
      secrets.trusted = tab;
    }
  },
}));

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
    // Other settings still save from the Tinder tab, through the background.
    expect(after.useTaste).toBe(false);
    expect(relayed.calls).toBeGreaterThan(0);
  });

  it.each([
    ["actions", { actions: MODES.autopilot }],
    ["aiOrder", { aiOrder: ["cloud"] }],
    ["aiProvider", { aiProvider: "ollama" }],
    ["ollamaUrl", { ollamaUrl: EVIL }],
    ["providers", { providers: { openai: { key: "", model: "evil-model" } } }],
  ])("undoes %s written straight to chrome.storage", async (field, patch) => {
    secrets.trusted = true;
    const before = await storage.getSavedSettings();
    const saved =
      (await browserStorage.getItem<Record<string, unknown>>(SETTINGS)) ?? {};
    await browserStorage.setItem(SETTINGS, { ...saved, ...patch });

    const after = await storage.getSavedSettings();
    expect(after[field as keyof typeof after]).toEqual(
      before[field as keyof typeof before],
    );
    // The Tinder tab reads chrome.storage: it sees the panel's value again.
    secrets.trusted = false;
    const tab = await storage.getSavedSettings();
    expect(tab[field as keyof typeof tab]).toEqual(
      field === "providers"
        ? {
            openai: { key: "", keySet: true, model: "gpt-5" },
            custom: {
              key: "",
              keySet: true,
              model: "m",
              baseUrl: "https://mine.example/v1",
            },
          }
        : before[field as keyof typeof before],
    );
  });

  it("keeps a 0.4 key's migrated provider slot after the upgrade", async () => {
    fakeBrowser.reset();
    resetFakeSecrets();
    await browserStorage.setItem(SETTINGS, {
      aiProvider: "openai",
      openaiKey: "sk-old",
      openaiBaseUrl: "https://old.example/v1",
      openaiModel: "m",
    });
    const first = await storage.getSavedSettings();
    // The migration's own write must not be undone as tampering.
    const again = await storage.getSavedSettings();
    expect(again.aiProvider).toBe(first.aiProvider);
    expect(Object.keys(again.providers)).toEqual(Object.keys(first.providers));
    expect(again.providers.custom).toMatchObject({ key: "sk-old", model: "m" });
  });

  it("the background takes settings from this extension's tabs only", async () => {
    const { applyContentSettings } = await import("./settings-relay");
    secrets.trusted = true;
    expect(
      await applyContentSettings({ useTaste: false }, { id: "other-ext" }),
    ).toBe(false);
    expect(
      await applyContentSettings({ useTaste: false }, { id: fromTab.id }),
    ).toBe(false);
    expect(await applyContentSettings(["x"], fromTab)).toBe(false);
    expect(
      await applyContentSettings({ actions: MODES.autopilot }, fromTab),
    ).toBe(false);
    const settings = await storage.getSavedSettings();
    expect(settings.useTaste).not.toBe(false);
    expect(settings.actions).toEqual(MODES.copilot);
  });

  it("panel changes to actions still stick", async () => {
    secrets.trusted = true;
    await storage.setSettings({ actions: MODES.autopilot });
    expect((await storage.getSavedSettings()).actions).toEqual(MODES.autopilot);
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

  it("keeps both of two overlapping panel saves", async () => {
    secrets.trusted = true;
    await Promise.all([
      storage.setSettings({ aiProvider: "openai" }),
      storage.setSettings({ aiOrder: ["builtin", "openai"] }),
    ]);
    expect(secrets.guarded?.aiProvider).toBe("openai");
    expect(secrets.guarded?.aiOrder).toEqual(["builtin", "openai"]);
    const settings = await storage.getSettings();
    expect(settings.aiProvider).toBe("openai");
    expect(settings.aiOrder.slice(0, 2)).toEqual(["builtin", "openai"]);
  });
});
