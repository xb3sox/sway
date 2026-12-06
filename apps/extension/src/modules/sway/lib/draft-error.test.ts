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

const { chat, draftErrorKey, lastAiError } = await import("./llm");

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
    expect(await chat(input)).toBe("");
    expect(lastAiError()).toBe(code);
    expect(draftErrorKey(lastAiError())).toBe(`ai.err.${code}`);
  });

  it("falls back to ai.none when the cause is unknown", async () => {
    send.mockRejectedValue(new Error("boom"));
    await chat(input);
    expect(draftErrorKey(lastAiError())).toBe("ai.none");
    expect(draftErrorKey(undefined)).toBe("ai.none");
  });

  it("clears the error once a provider answers", async () => {
    send.mockRejectedValueOnce(aiError("rate"));
    await chat(input);
    send.mockResolvedValueOnce("hi");
    expect(await chat(input)).toBe("hi");
    expect(lastAiError()).toBeUndefined();
  });
});
