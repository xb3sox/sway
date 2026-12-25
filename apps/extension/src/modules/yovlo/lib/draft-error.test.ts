import { beforeEach, describe, expect, it, vi } from "vitest";

import { aiError, statusCode } from "./providers";

import type { AiErrorCode } from "./providers";

const settings = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));
const send = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<string>>());

vi.mock("~/lib/messaging", () => ({
  Message: { AI_CHAT: "ai:chat" },
  sendMessage: send,
}));
vi.mock("~/lib/api", () => ({ api: {} }));
vi.mock("~/lib/auth", () => ({ authClient: {} }));
vi.mock("./storage", () => ({
  storage: {
    getSettings: () => Promise.resolve(settings.current),
    getCloudAi: () => Promise.resolve(false),
    getCloudConsent: () => Promise.resolve(null),
    getFreeDrafts: () => Promise.resolve(null),
    setAiOk: () => Promise.resolve(),
  },
}));

const { chatResult, draftErrorKey } = await import("./llm");
const { generateInsight } = await import("./ai");

const CODES: AiErrorCode[] = [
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
  "cloud",
  "slow",
  "paused",
  "credit",
  "setup",
  "empty",
  "ollama",
];

const input = { system: "s", prompt: "p" };

describe("draft errors", () => {
  beforeEach(() => {
    vi.stubGlobal("location", { protocol: "http:" });
    send.mockReset();
    settings.current = { aiProvider: "openai", aiOrder: ["openai"] };
  });

  it.each(CODES)("a %s failure shows ai.err.%s", async (code) => {
    send.mockRejectedValue(aiError(code));
    const result = await chatResult(input);
    expect(result).toEqual({ text: "", error: code });
    expect(draftErrorKey(result.error)).toBe(`ai.err.${code}`);
  });

  it("no cause at all means no AI is set up", async () => {
    settings.current = {
      aiProvider: "auto",
      aiOrder: ["openai"],
      providers: {},
    };
    const result = await chatResult(input);
    expect(send).not.toHaveBeenCalled();
    expect(draftErrorKey(result.error)).toBe("ai.none");
  });

  it.each([
    ["answers 500", aiError(statusCode(500))],
    ["breaks some other way", new Error("boom")],
  ])("an AI that %s is never called missing", async (_, failure) => {
    // Auto: this browser has no AI of its own, and the user's own one fails.
    settings.current = {
      aiProvider: "auto",
      aiOrder: ["builtin", "openai"],
      providers: { openai: { key: "k", model: "m" } },
    };
    send.mockRejectedValue(failure);
    expect(draftErrorKey((await chatResult(input)).error)).toBe(
      "ai.err.unknown",
    );
  });

  it("notes on a match keep the reason too", async () => {
    send.mockRejectedValue(aiError(statusCode(500)));
    const match = { matchId: "m", name: "Lina", messages: [], updatedAt: 0 };
    expect(await generateInsight(match)).toEqual({
      error: "noAi",
      code: "unknown",
    });
  });

  it("keeps each call's reason when calls overlap", async () => {
    send.mockRejectedValueOnce(aiError("rate")).mockResolvedValueOnce("hi");
    const [failed, ok] = await Promise.all([
      chatResult(input),
      chatResult(input),
    ]);
    expect(failed.error).toBe("rate");
    expect(ok).toEqual({ text: "hi" });
  });

  it("a missing provider doesn't hide a later one's fix", async () => {
    // Auto with no keys: Ollama (always "set up") isn't running, the next
    // provider needs its download. The download is what the user can fix.
    settings.current = {
      aiProvider: "auto",
      aiOrder: ["ollama", "custom"],
      providers: { custom: { baseUrl: "http://x", key: "k" } },
    };
    send
      .mockRejectedValueOnce(aiError("offline"))
      .mockRejectedValueOnce(aiError("download"));
    expect((await chatResult(input)).error).toBe("download");
  });
});
