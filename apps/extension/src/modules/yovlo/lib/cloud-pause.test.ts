import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CloudPause } from "./storage";

const mocks = vi.hoisted(() => ({
  post: vi.fn<() => Promise<Response>>(),
  settings: {} as Record<string, unknown>,
  pause: null as CloudPause | null,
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
    setCloudAi: () => Promise.resolve(),
    setAiOk: () => Promise.resolve(),
    getCloudPause: () => Promise.resolve(mocks.pause),
    setCloudPause: (pause: CloudPause | null) => {
      mocks.pause = pause;
      return Promise.resolve();
    },
  },
}));

const { chatResult, testProvider } = await import("./llm");

const MINUTE = 60_000;
const down = () =>
  mocks.post.mockImplementation(() =>
    Promise.resolve(Response.json({}, { status: 503 })),
  );
const up = () =>
  mocks.post.mockImplementation(() =>
    Promise.resolve(Response.json({ text: "hey" })),
  );

/** A drafting pass on its own, or the user pressing Write. */
const auto = () => chatResult({ system: "s", prompt: "p", auto: true });
const write = () => chatResult({ system: "s", prompt: "p" });

/** Every 20 seconds for this long; returns when Cloud was asked (minutes). */
const run = async (duration: number) => {
  const asked: number[] = [];
  const start = Date.now();
  while (Date.now() - start < duration) {
    const before = mocks.post.mock.calls.length;
    await auto();
    if (mocks.post.mock.calls.length > before)
      asked.push(Math.round((Date.now() - start) / MINUTE));
    await vi.advanceTimersByTimeAsync(20_000);
  }
  return asked;
};

describe("automatic drafting during a Cloud outage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("location", { protocol: "chrome-extension:" });
    mocks.post.mockReset();
    mocks.pause = null;
    mocks.settings = { aiProvider: "cloud", aiOrder: ["cloud"] };
    down();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("asks less and less, at most 15 minutes apart", async () => {
    expect(await run(61 * MINUTE)).toEqual([0, 1, 3, 7, 15, 30, 45, 60]);
  });

  it("says Cloud has a problem while it waits", async () => {
    await auto();
    expect(await auto()).toEqual({ text: "", error: "cloud" });
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });

  it("ends with the next success", async () => {
    await auto();
    await vi.advanceTimersByTimeAsync(MINUTE);
    up();
    expect((await auto()).text).toBe("hey");
    expect((await auto()).text).toBe("hey");
    expect(mocks.pause).toBeNull();
  });

  it("ends when the user presses Write, and starts small again", async () => {
    await run(10 * MINUTE);
    await write();
    expect(await run(2 * MINUTE)).toEqual([1]);
  });

  it("ends when a Cloud test works", async () => {
    await auto();
    up();
    await testProvider("cloud");
    expect(mocks.pause).toBeNull();
  });

  it("leaves the user's other AI providers working", async () => {
    mocks.settings = {
      aiProvider: "auto",
      aiOrder: ["cloud", "ollama"],
      ollamaModel: "m",
      ollamaUrl: "http://localhost:11434",
    };
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockImplementation(() =>
          Promise.resolve(Response.json({ message: { content: "local" } })),
        ),
    );
    expect((await auto()).text).toBe("local");
    expect((await auto()).text).toBe("local");
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });

  it("does not pause for the user's own limit", async () => {
    mocks.post.mockImplementation(() =>
      Promise.resolve(Response.json({}, { status: 429 })),
    );
    await auto();
    expect(mocks.pause).toBeNull();
  });
});
