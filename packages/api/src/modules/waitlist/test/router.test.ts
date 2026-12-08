import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HttpException } from "@workspace/shared/utils";

const mocks = vi.hoisted(() => ({
  add: vi.fn<(email: string) => Promise<void>>(),
  admit: vi.fn<(key: string) => Promise<boolean>>(),
}));

vi.mock("../queries", () => ({
  addToWaitlist: mocks.add,
  admitWaitlistAttempt: mocks.admit,
}));

vi.mock("../../../middleware", () => ({
  // The real `validate` only adds localized messages on top of zValidator.
  validate: zValidator,
}));

const { waitlistRouter } = await import("../router");

const app = new Hono()
  .route("/waitlist", waitlistRouter)
  .onError((error, c) =>
    c.json(
      { message: error.message },
      error instanceof HttpException ? (error.status as 429 | 503) : 500,
    ),
  );

const join = (body: unknown, headers: Record<string, string> = {}) =>
  app.request("/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("waitlist router", () => {
  beforeEach(() => {
    mocks.add.mockReset().mockResolvedValue(undefined);
    mocks.admit.mockReset().mockResolvedValue(true);
  });

  it("stores a valid email, lowercased and trimmed", async () => {
    const response = await join({ email: "  Ada@Example.COM " });
    expect(response.status).toBe(200);
    expect(mocks.add).toHaveBeenCalledWith("ada@example.com");
  });

  it("never echoes the email back", async () => {
    const response = await join({ email: "ada@example.com" });
    const text = await response.text();
    expect(text).not.toContain("ada");
    expect(JSON.parse(text)).toEqual({ ok: true });
  });

  it("rejects an invalid email without storing it", async () => {
    const response = await join({ email: "not-an-email" });
    expect(response.status).toBe(400);
    expect(mocks.add).not.toHaveBeenCalled();
    expect(mocks.admit).not.toHaveBeenCalled();
  });

  it("rejects extra fields", async () => {
    const response = await join({ email: "ada@example.com", name: "Ada" });
    expect(response.status).toBe(400);
  });

  it("refuses over the rate limit, storing nothing", async () => {
    mocks.admit.mockResolvedValue(false);
    const response = await join({ email: "ada@example.com" });
    expect(response.status).toBe(429);
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it("keys the limit on a hash of the client address, not the address", async () => {
    await join(
      { email: "a@example.com" },
      { "x-forwarded-for": "1.2.3.4, 10.0.0.1" },
    );
    await join({ email: "b@example.com" }, { "x-forwarded-for": "1.2.3.4" });
    await join({ email: "c@example.com" }, { "x-forwarded-for": "5.6.7.8" });
    const [first, second, third] = mocks.admit.mock.calls.map(([key]) => key);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(first).not.toContain("1.2.3.4");
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  it("keys IPv6 clients on their /64, so rotating within it doesn't help", async () => {
    const keyFor = async (address: string) => {
      mocks.admit.mockClear();
      await join({ email: "a@example.com" }, { "x-real-ip": address });
      return mocks.admit.mock.calls[0]?.[0];
    };
    const home = await keyFor("2001:db8:1:2::1");
    expect(await keyFor("2001:db8:1:2:ffff:ffff:ffff:ffff")).toBe(home);
    expect(await keyFor("2001:0DB8:0001:0002:0:0:0:9")).toBe(home);
    expect(await keyFor("2001:db8:1:3::1")).not.toBe(home);
    // IPv4-mapped IPv6 is the IPv4 address.
    expect(await keyFor("::ffff:1.2.3.4")).toBe(await keyFor("1.2.3.4"));
  });

  it("says unavailable, not a bare 500, before the migration", async () => {
    mocks.admit.mockRejectedValue(
      Object.assign(new Error("relation does not exist"), { code: "42P01" }),
    );
    const response = await join({ email: "ada@example.com" });
    expect(response.status).toBe(503);
  });

  it("other database errors stay errors", async () => {
    mocks.add.mockRejectedValue(new Error("boom"));
    const response = await join({ email: "ada@example.com" });
    expect(response.status).toBe(500);
  });
});
