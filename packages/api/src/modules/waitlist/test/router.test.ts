import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HttpException } from "@workspace/shared/utils";

vi.mock("../../../env", () => ({
  env: { BETTER_AUTH_SECRET: "a-test-value" },
}));

const mocks = vi.hoisted(() => ({
  add: vi.fn<(email: string, locale: string | null) => Promise<void>>(),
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

const EMAIL = "Someone@Example.com";

describe("waitlist router", () => {
  beforeEach(() => {
    mocks.add.mockReset().mockResolvedValue();
    mocks.admit.mockReset().mockResolvedValue(true);
  });

  it("stores a valid email and does not echo it back", async () => {
    const response = await join({ email: EMAIL });
    expect(response.status).toBe(200);
    expect(mocks.add).toHaveBeenCalledWith(EMAIL, "en");
    const text = await response.text();
    expect(text.toLowerCase()).not.toContain("someone");
    expect(JSON.parse(text)).toEqual({ ok: true });
  });

  it("stores the page language, else the request's", async () => {
    await join({ email: EMAIL, locale: "ar" });
    await join({ email: EMAIL }, { "accept-language": "es-ES,es;q=0.9" });
    await join({ email: EMAIL, locale: "xx" }, { cookie: "locale=zz" });
    expect(mocks.add.mock.calls.map(([, locale]) => locale)).toEqual([
      "ar",
      "es",
      null,
    ]);
  });

  it("rejects an invalid email without storing it", async () => {
    expect((await join({ email: "not-an-email" })).status).toBe(400);
    expect((await join({})).status).toBe(400);
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it("rejects an over-long email", async () => {
    const email = `${"a".repeat(250)}@example.com`;
    expect((await join({ email })).status).toBe(400);
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it("returns 429 once the client is over the limit", async () => {
    mocks.admit.mockResolvedValue(false);
    expect((await join({ email: EMAIL })).status).toBe(429);
    expect(mocks.add).not.toHaveBeenCalled();
  });

  it("rate-limits by a hash of the client IP, never the raw IP", async () => {
    await join(
      { email: EMAIL },
      { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
    );
    await join({ email: EMAIL }, { "x-forwarded-for": "203.0.113.7" });
    await join({ email: EMAIL }, { "x-forwarded-for": "198.51.100.2" });
    const [first, second, third] = mocks.admit.mock.calls.map(([key]) => key);
    expect(first).toBe(second);
    expect(first).not.toBe(third);
    expect(first).not.toContain("203.0.113.7");
  });

  it("buckets IPv6 clients by /64", async () => {
    const { clientBucket } = await import("../router");
    expect(clientBucket("2001:db8:1:2:aaaa::1")).toBe(
      clientBucket("2001:0db8:1:2::ffff"),
    );
    expect(clientBucket("2001:db8:1:2::1")).not.toBe(
      clientBucket("2001:db8:1:3::1"),
    );
    expect(clientBucket("203.0.113.7")).toBe("203.0.113.7");
  });

  it("counts invalid requests against the limit too", async () => {
    await join({ email: "nope" });
    expect(mocks.admit).toHaveBeenCalledOnce();
  });

  it("answers 503 when the waitlist tables are missing", async () => {
    mocks.admit.mockRejectedValue(
      Object.assign(new Error("relation does not exist"), { code: "42P01" }),
    );
    expect((await join({ email: EMAIL })).status).toBe(503);
  });
});
