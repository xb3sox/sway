import { describe, expect, it } from "vitest";

import { rateLimit } from "../rate-limit";
import { parseTelegramUpdate } from "../telegram";

// Minimal Hono-like context stub for the rate limiter middleware.
const createContext = (userId?: string, ip?: string, method = "GET") => {
  const headers: Record<string, string> = ip ? { "x-forwarded-for": ip } : {};
  const calls: string[] = [];

  return {
    var: { user: userId ? { id: userId } : undefined },
    req: { header: (name: string) => headers[name], method },
    // middleware contract: (c, next) — next records invocation
    _calls: calls,
  };
};

describe("rateLimit", () => {
  it("allows requests under the limit and blocks after it", async () => {
    const middleware = rateLimit({
      limit: 3,
      windowMs: 60_000,
      bucket: "test-ai",
    });
    const run = async (userId: string) => {
      const c = createContext(userId);
      let nextCalled = false;
      await middleware(c as never, async () => {
        nextCalled = true;
      });
      return nextCalled;
    };

    expect(await run("user-1")).toBe(true);
    expect(await run("user-1")).toBe(true);
    expect(await run("user-1")).toBe(true);

    await expect(run("user-1")).rejects.toThrow(/Too many requests/);

    // Other users have their own bucket.
    expect(await run("user-2")).toBe(true);
  });

  it("ignores methods outside the configured list", async () => {
    const middleware = rateLimit({
      limit: 1,
      windowMs: 60_000,
      bucket: "test-write",
      methods: ["POST"],
    });
    const run = async (method: string) => {
      const c = createContext("user-3", undefined, method);
      let nextCalled = false;
      await middleware(c as never, async () => {
        nextCalled = true;
      });
      return nextCalled;
    };

    // Reads bypass the write bucket entirely, so they never consume it.
    expect(await run("GET")).toBe(true);
    expect(await run("GET")).toBe(true);
    expect(await run("POST")).toBe(true);
    await expect(run("POST")).rejects.toThrow(/Too many requests/);
  });

  it("does not key unauthenticated callers by spoofable x-forwarded-for", async () => {
    const middleware = rateLimit({
      limit: 1,
      windowMs: 60_000,
      bucket: "test-anonymous",
    });
    const run = async (ip: string) => {
      const c = createContext(undefined, ip);
      let nextCalled = false;
      await middleware(c as never, async () => {
        nextCalled = true;
      });
      return nextCalled;
    };

    // A fresh forged header must not buy a fresh budget.
    expect(await run("1.1.1.1")).toBe(true);
    await expect(run("2.2.2.2")).rejects.toThrow(/Too many requests/);
  });
});

describe("parseTelegramUpdate", () => {
  it("parses commands with link codes", () => {
    const parsed = parseTelegramUpdate({
      message: { chat: { id: 42, username: "basem" }, text: "/start ABC123" },
    });

    expect(parsed).toEqual({
      chatId: "42",
      username: "basem",
      command: "start",
      args: ["ABC123"],
    });
  });

  it("parses /approve with a recommendation id", () => {
    const parsed = parseTelegramUpdate({
      message: { chat: { id: 7 }, text: "/approve rec_1" },
    });

    expect(parsed?.command).toBe("approve");
    expect(parsed?.args).toEqual(["rec_1"]);
  });

  it("returns null for non-message updates", () => {
    expect(parseTelegramUpdate({})).toBeNull();
    expect(parseTelegramUpdate({ message: { chat: { id: 1 } } })).toBeNull();
  });

  it("captures the sender id and chat type for identity checks", () => {
    const parsed = parseTelegramUpdate({
      message: {
        chat: { id: 42, type: "group", username: "basem" },
        from: { id: 7 },
        text: "/pause",
      },
    });

    expect(parsed?.senderId).toBe("7");
    expect(parsed?.chatType).toBe("group");
    expect(parsed?.command).toBe("pause");
  });

  it("marks unknown text as unknown command", () => {
    const parsed = parseTelegramUpdate({
      message: { chat: { id: 1 }, text: "hello there" },
    });

    expect(parsed?.command).toBe("unknown");
  });
});
