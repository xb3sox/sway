import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  post: vi.fn<() => Promise<Response>>(),
  setCloudAi: vi.fn<(ok: boolean) => Promise<void>>(),
  settings: {} as Record<string, unknown>,
}));

vi.mock("~/lib/messaging", () => ({
  Message: { AI_CHAT: "ai:chat" },
  sendMessage: vi.fn<() => Promise<string>>(),
}));
vi.mock("~/lib/api", () => ({
  api: { yovlo: { draft: { $post: mocks.post } } },
}));
vi.mock("~/lib/auth", () => ({
  authClient: {
    getSession: () => Promise.resolve({ user: { id: "user-1" } }),
  },
}));
vi.mock("./storage", () => ({
  storage: {
    getSettings: () => Promise.resolve(mocks.settings),
    getCloudAi: () => Promise.resolve(true),
    getCloudConsent: () => Promise.resolve("user-1"),
    setCloudAi: mocks.setCloudAi,
    setAiOk: () => Promise.resolve(),
    getCloudPause: () => Promise.resolve(null),
    setCloudPause: () => Promise.resolve(),
  },
}));

const { chatResult, draftErrorKey } = await import("./llm");

/** What the server sends: the current one, or (401, 500) an older one. */
const answer = (status: number, code = "common:error.general") =>
  mocks.post.mockResolvedValue(Response.json({ code }, { status }));

const draft = () => chatResult({ system: "s", prompt: "p" });

describe("YOVLO Cloud answers", () => {
  beforeEach(() => {
    vi.stubGlobal("location", { protocol: "chrome-extension:" });
    mocks.post.mockReset();
    mocks.setCloudAi.mockReset().mockResolvedValue();
    mocks.settings = { aiProvider: "cloud", aiOrder: ["cloud"] };
  });

  it.each([
    ["the new server's outage answer", 503],
    ["an older server's crash", 500],
    ["a gateway error page", 502],
  ])("%s says the problem is ours and keeps Cloud on", async (_, status) => {
    answer(status);
    const result = await draft();
    expect(result).toEqual({ text: "", error: "cloud" });
    expect(draftErrorKey(result.error)).toBe("ai.err.cloud");
    expect(mocks.setCloudAi).not.toHaveBeenCalled();
  });

  it.each([
    ["signed out", 401],
    ["the plan ended", 403],
  ])("%s still turns Cloud off", async (_, status) => {
    answer(status);
    expect((await draft()).error).toBe("plan");
    expect(mocks.setCloudAi).toHaveBeenCalledWith(false);
  });

  it("an older server's passed-through 402 reads as before", async () => {
    answer(402);
    expect((await draft()).error).toBe("offline");
    expect(mocks.setCloudAi).not.toHaveBeenCalled();
  });

  it("the user's own daily limit stays its own message", async () => {
    answer(429);
    expect((await draft()).error).toBe("rate");
    expect(mocks.setCloudAi).not.toHaveBeenCalled();
  });

  it("an outage is not hidden by providers that were never there", async () => {
    // Auto: Ollama is not running, Cloud is down.
    mocks.settings = {
      aiProvider: "auto",
      aiOrder: ["ollama", "cloud"],
      ollamaModel: "m",
      ollamaUrl: "http://localhost:11434",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError("refused")),
    );
    answer(503);
    expect((await draft()).error).toBe("cloud");
  });

  it("no internet is said as such, never as an AI that is not running", async () => {
    mocks.post.mockRejectedValue(new TypeError("Failed to fetch"));
    expect((await draft()).error).toBe("internet");
  });

  it("an empty answer is said as such, whatever else was never there", async () => {
    // Auto: no Ollama was ever set up, and Cloud answers with nothing.
    mocks.settings = {
      aiProvider: "auto",
      aiOrder: ["builtin", "ollama", "cloud"],
      ollamaModel: "",
      ollamaUrl: "http://localhost:11434",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError("refused")),
    );
    mocks.post.mockResolvedValue(Response.json({ text: "" }));
    const result = await draft();
    expect(result.error).toBe("empty");
    expect(draftErrorKey(result.error)).toBe("ai.err.empty");
  });

  it.each([
    ["is not running", () => Promise.reject(new TypeError("refused"))],
    [
      "breaks",
      () => Promise.resolve(new Response("no memory", { status: 500 })),
    ],
  ])("an Ollama that %s is named, not the browser's own AI", async (_, ask) => {
    mocks.settings = {
      aiProvider: "auto",
      aiOrder: ["builtin", "ollama"],
      ollamaModel: "m",
      ollamaUrl: "http://localhost:11434",
    };
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(ask));
    const result = await draft();
    expect(result.error).toBe("ollama");
    expect(draftErrorKey(result.error)).toBe("ai.err.ollama");
  });

  it.each([
    ["was never set up", "", "setup"],
    ["answered before", "m", "ollama"],
  ])("an Ollama that %s", async (_, ollamaModel, error) => {
    mocks.settings = {
      aiProvider: "auto",
      aiOrder: ["ollama"],
      ollamaModel,
      ollamaUrl: "http://localhost:11434",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError("refused")),
    );
    expect((await draft()).error).toBe(error);
  });
});
