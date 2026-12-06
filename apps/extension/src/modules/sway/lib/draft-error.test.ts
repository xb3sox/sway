import { beforeEach, describe, expect, it, vi } from "vitest";

import { aiError } from "./providers";

import type { AiErrorCode } from "./providers";

const send = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<string>>());

vi.mock("~/lib/messaging", () => ({
  Message: { AI_CHAT: "ai:chat" },
  sendMessage: send,
}));
vi.mock("~/lib/api", () => ({ api: {} }));
vi.mock("~/lib/auth", () => ({ authClient: {} }));
vi.mock("./storage", () => ({
  storage: {
    getSettings: () =>
      Promise.resolve({ aiProvider: "openai", aiOrder: ["openai"] }),
    getCloudAi: () => Promise.resolve(false),
    getCloudConsent: () => Promise.resolve(null),
    setAiOk: () => Promise.resolve(),
  },
}));

const { chatResult, draftErrorKey } = await import("./llm");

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
  "setup",
];

const input = { system: "s", prompt: "p" };

describe("draft errors", () => {
  beforeEach(() => {
    vi.stubGlobal("location", { protocol: "http:" });
    send.mockReset();
  });

  it.each(CODES)("a %s failure shows ai.err.%s", async (code) => {
    send.mockRejectedValue(aiError(code));
    const result = await chatResult(input);
    expect(result).toEqual({ text: "", error: code });
    expect(draftErrorKey(result.error)).toBe(`ai.err.${code}`);
  });

  it("falls back to ai.none when the cause is unknown", async () => {
    send.mockRejectedValue(new Error("boom"));
    expect(draftErrorKey((await chatResult(input)).error)).toBe("ai.none");
    expect(draftErrorKey(undefined)).toBe("ai.none");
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
});
