import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { storage } from "./storage";

import type { Conversation } from "./storage";

interface DraftCall {
  json: { free?: boolean; json?: boolean };
}
const post = vi.hoisted(() =>
  vi.fn<(call: DraftCall, more: unknown) => Promise<Response>>(),
);
vi.mock("~/lib/messaging", () => ({
  Message: { AI_CHAT: "ai:chat" },
  sendMessage: vi.fn<() => Promise<string>>(),
}));
// The site, mocked: tests never call the real server.
vi.mock("~/lib/api", () => ({ api: { yovlo: { draft: { $post: post } } } }));
vi.mock("~/lib/auth", () => ({
  authClient: {
    getSession: () => Promise.resolve({ user: { id: "user-1" } }),
  },
}));
vi.mock("./secrets", () => import("./secrets.fake"));

const { draftFor } = await import("./ai");
const { chatResult } = await import("./llm");

const thread: Conversation = {
  matchId: "m1",
  name: "Lina",
  messages: [
    {
      role: "them",
      content: "I spent all of Saturday hiking, how was yours?",
      sentAt: "2026-12-20T10:00:00.000Z",
    },
  ],
  updatedAt: Date.parse("2026-12-20T10:00:00.000Z"),
};
const write = (many = false) =>
  draftFor(thread, "auto", undefined, many, undefined, false, false);
const autopilot = () =>
  draftFor(thread, "auto", undefined, false, undefined, true, true);
const answers = (body: Record<string, unknown>, status = 200) =>
  post.mockImplementation(() =>
    Promise.resolve(Response.json(body, { status })),
  );

describe("free Cloud drafts", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.stubGlobal("location", { protocol: "chrome-extension:" });
    vi.stubGlobal("chrome", fakeBrowser);
    post.mockReset();
    await storage.setSettings({ aiProvider: "cloud" });
    await storage.setFreeDrafts(20);
    await storage.setFreeConsent("user-1");
  });
  afterEach(() => vi.unstubAllGlobals());

  it("a tap on Write takes one, and the new count is kept", async () => {
    answers({ text: "Which trail did you take?", freeDrafts: 19 });
    expect((await write()).text).toBe("Which trail did you take?");
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]?.[0].json.free).toBe(true);
    expect(await storage.getFreeDrafts()).toBe(19);
  });

  it("one tap never takes a second one, even when the answer is no use", async () => {
    answers({ text: "text me on WhatsApp", freeDrafts: 19 });
    const result = await write(true);
    expect(result).toMatchObject({ text: "", error: "unusable" });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "a cut-off list",
      '{"options":["Which trail did you take?","Was it a long one?","I once got lo',
      ["Which trail did you take?", "Was it a long one?"],
    ],
    [
      "a fenced list with a trailing comma",
      '```json\n{"options":["Which trail did you take?","Was it a long one?",]}\n```',
      ["Which trail did you take?", "Was it a long one?"],
    ],
  ])("shows the good replies in %s", async (_, text, shown) => {
    answers({ text, freeDrafts: 19 });
    const result = await write(true);
    expect(result.text).toBe(shown[0]);
    expect(result.options ?? [result.text]).toEqual(shown);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]?.[0].json.json).toBe(true);
  });

  it.each([
    ["half a list", '{"options":["Which trail did yo'],
    ["half a sentence", "Which trail did you"],
    ["a list's introduction", "Here are three options for you!"],
    ["a refusal", "I'm sorry, but I can't help with that."],
    ["a polite refusal", "Unfortunately, I can't help with that request."],
    ["thinking aloud", "The user wants a playful reply to Lina."],
    ["an error object", '{"error":"Too long."}'],
    ["a risky reply in plain text", "Text me on WhatsApp instead?"],
    [
      "a risky reply in a cut-off list",
      '{"options":["Text me on WhatsApp instead?","a',
    ],
    [
      "another risky one in a cut-off list",
      '{"options":["What is your number?","a',
    ],
  ])("never shows %s", async (_, text) => {
    answers({ text, freeDrafts: 19 });
    const result = await write(true);
    expect(result).toMatchObject({ text: "", error: "unusable" });
    expect(result.options).toBeUndefined();
  });

  it("Autopilot, notes and everything else never ask", async () => {
    answers({ text: "hey", freeDrafts: 19 });
    expect((await autopilot()).text).toBe("");
    expect((await chatResult({ system: "s", prompt: "p" })).text).toBe("");
    expect(post).not.toHaveBeenCalled();
  });

  it("nothing goes out before Cloud is switched on", async () => {
    await storage.setFreeConsent(null);
    await write();
    expect(post).not.toHaveBeenCalled();
  });

  it("nor for another account's switch", async () => {
    await storage.setFreeConsent("user-2");
    await write();
    expect(post).not.toHaveBeenCalled();
  });

  it("nor with none left, or a server that offers none", async () => {
    await storage.setFreeDrafts(0);
    await write();
    await storage.setFreeDrafts(null);
    await write();
    expect(post).not.toHaveBeenCalled();
  });

  it("a plan's Cloud needs its own switch, for Autopilot too", async () => {
    await storage.setCloudAi(true);
    await write();
    await autopilot();
    expect(post).not.toHaveBeenCalled();
  });

  it("used up in another browser: known at once", async () => {
    answers({}, 403);
    expect((await write()).error).toBe("plan");
    expect(await storage.getFreeDrafts()).toBe(0);
  });

  it.each([
    ["an outage", {}, 503, "cloud"],
    [
      "a pause after too many tries",
      { code: "extension:ai.err.paused" },
      429,
      "paused",
    ],
    ["a draft being written", { code: "error.general" }, 429, "rate"],
    ["an empty answer", { text: "" }, 200, "unusable"],
  ])("%s is asked for once per tap", async (_, body, status, error) => {
    answers(body, status);
    expect((await write(true)).error).toBe(error);
    expect(post).toHaveBeenCalledTimes(1);
    expect(await storage.getFreeDrafts()).toBe(20);
  });

  it("too slow, with an Ollama that isn't running tried first", async () => {
    await storage.setSettings({ aiProvider: "auto" });
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError("refused")),
    );
    answers({}, 504);
    expect((await write(true)).error).toBe("slow");
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("too slow: says so, asks once and counts nothing", async () => {
    answers({}, 504);
    expect((await write(true)).error).toBe("slow");
    expect(post).toHaveBeenCalledTimes(1);
    expect(await storage.getFreeDrafts()).toBe(20);
  });

  it("gives up by itself when even the server's answer never comes", async () => {
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(AbortSignal.abort());
    post.mockRejectedValue(new DOMException("aborted", "AbortError"));
    expect((await write()).error).toBe("slow");
    expect(timeout).toHaveBeenCalledWith(35_000);
    timeout.mockRestore();
  });
});
