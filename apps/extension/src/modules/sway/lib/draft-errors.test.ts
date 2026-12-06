import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { draftFor } from "./ai";
import { aiErrorKey, chatResult, failureOf } from "./llm";
import { storage } from "./storage";

import type { AiErrorCode } from "./providers";
import type { Conversation } from "./storage";

// The panel is a trusted page: keys would come from IndexedDB (none in tests).
vi.mock("./secrets", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./secrets")>()),
  getKeys: async () => ({}),
}));

const CODES = [
  "key",
  "origin",
  "rate",
  "model",
  "permission",
  "offline",
  "timeout",
  "download",
  "unavailable",
  "plan",
  "empty",
  "setup",
  "unknown",
] as const satisfies readonly AiErrorCode[];

const THREAD: Conversation = {
  matchId: "m1",
  name: "Lina",
  messages: [{ role: "them", content: "hey, how was your weekend?" }],
  updatedAt: 1,
};

const ollamaAnswers = (answer: () => Promise<Response>) =>
  vi.stubGlobal("fetch", vi.fn(answer));
const ask = () => chatResult({ system: "s", prompt: "p" });
const status = (code: number) => async () =>
  new Response("nope", { status: code });

describe("draft error message", () => {
  it.each(CODES)("%s → its own ai.err message", (code) => {
    expect(aiErrorKey(code)).toBe(`ai.err.${code}`);
  });

  it("says no AI is connected when there was nothing to try", () => {
    expect(aiErrorKey(undefined)).toBe("ai.none");
  });

  it("shows the failure the user can act on", () => {
    expect(failureOf(["offline", "download"])).toBe("download");
    expect(failureOf(["key", "offline"])).toBe("key");
    expect(failureOf(["offline", "unavailable"])).toBe("offline");
    expect(failureOf([])).toBeUndefined();
  });
});

describe("chatResult keeps why the draft failed", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.stubGlobal("location", { protocol: "chrome-extension:" });
    await storage.setSettings({ aiProvider: "ollama", ollamaModel: "m" });
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    [429, "rate"],
    [403, "origin"],
    [404, "model"],
    [402, "plan"],
    [500, "unknown"],
  ] as const)("HTTP %i → %s", async (code, expected) => {
    ollamaAnswers(status(code));
    expect(await ask()).toEqual({ text: "", code: expected });
  });

  it("offline", async () => {
    ollamaAnswers(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await ask()).toEqual({ text: "", code: "offline" });
  });

  it("timeout", async () => {
    ollamaAnswers(async () => {
      throw Object.assign(new Error("slow"), { name: "TimeoutError" });
    });
    expect(await ask()).toEqual({ text: "", code: "timeout" });
  });

  it("empty", async () => {
    ollamaAnswers(async () => Response.json({ message: { content: " " } }));
    expect(await ask()).toEqual({ text: "", code: "empty" });
  });

  it("built-in model missing → unavailable", async () => {
    await storage.setSettings({ aiProvider: "builtin" });
    expect(await ask()).toEqual({ text: "", code: "unavailable" });
  });

  it("auto: a missing Ollama doesn't hide the built-in model's download", async () => {
    ollamaAnswers(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("LanguageModel", {
      availability: async () => "downloadable",
    });
    await storage.setSettings({
      aiProvider: "auto",
      aiOrder: ["ollama", "builtin"],
    });
    expect(await ask()).toEqual({ text: "", code: "download" });
  });

  it("no code on success", async () => {
    ollamaAnswers(async () => Response.json({ message: { content: "hi" } }));
    expect(await ask()).toEqual({ text: "hi" });
  });

  it("draftFor hands the code to the chat and plan-date screens", async () => {
    ollamaAnswers(status(401));
    await storage.setSettings({ aiProvider: "ollama", ollamaModel: "m" });
    const result = await draftFor(THREAD, "date", "coffee, Sat at 16:00");
    expect(result.text).toBe("");
    expect(result.error).toBe("origin");

    ollamaAnswers(status(429));
    expect((await draftFor(THREAD, "auto", undefined, true)).error).toBe(
      "rate",
    );
  });
});
