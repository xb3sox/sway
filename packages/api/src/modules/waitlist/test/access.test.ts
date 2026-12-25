import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HttpException } from "@workspace/shared/utils";

import { originGuards } from "../../../lib/origins";

/**
 * Export, unsubscribe and cleanup behind the real origin guards and admin middleware;
 * only the session and the database are faked.
 */
const mocks = vi.hoisted(() => {
  // The real middleware loads the auth env; no value of it is used here.
  process.env.SKIP_ENV_VALIDATION = "1";
  return {
    getSession: vi.fn<() => Promise<{ user: { role: string } } | null>>(),
    list: vi.fn<() => Promise<unknown[]>>(),
    remove: vi.fn<(token: string) => Promise<void>>(),
    expire: vi.fn<() => Promise<void>>(),
    expireAttempts: vi.fn<() => Promise<void>>(),
    env: { NEXT_PUBLIC_URL: "https://yovlo.test" } as {
      CRON_SECRET?: string;
      NEXT_PUBLIC_URL: string;
    },
  };
});

vi.mock("@workspace/auth/server", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("../../../env", () => ({ env: mocks.env }));
vi.mock("../queries", () => ({
  listWaitlist: mocks.list,
  removeFromWaitlist: mocks.remove,
  deleteExpiredAttempts: mocks.expireAttempts,
  deleteExpiredWaitlist: mocks.expire,
  addToWaitlist: vi.fn<() => Promise<void>>(),
  admitWaitlistAttempt: vi.fn<() => Promise<boolean>>(),
}));

const { adminRouter } = await import("../../admin/router");
const { waitlistRouter } = await import("../router");

const app = new Hono()
  .basePath("/api")
  .use(...originGuards(["https://yovlo.test"]))
  .route("/admin", adminRouter)
  .route("/waitlist", waitlistRouter)
  .onError((error, c) => {
    // The cross-site guard throws Hono's own error.
    if (error instanceof HTTPException) return error.getResponse();
    return c.json(
      { message: error.message },
      error instanceof HttpException ? (error.status as 401 | 403) : 500,
    );
  });

const TOKEN = crypto.randomUUID();
const UNSUBSCRIBE = "/api/waitlist/unsubscribe";

/** What the page's button sends. */
const leave = (body: unknown, path = UNSUBSCRIBE) =>
  app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const cleanup = (authorization?: string) =>
  app.request("/api/waitlist/cleanup", {
    headers: authorization ? { authorization } : {},
  });

beforeEach(() => {
  mocks.getSession.mockReset().mockResolvedValue(null);
  mocks.remove.mockReset().mockResolvedValue();
  mocks.list.mockReset().mockResolvedValue([]);
  mocks.expire.mockReset().mockResolvedValue();
  mocks.expireAttempts.mockReset().mockResolvedValue();
  mocks.env.CRON_SECRET = "cron-secret";
});

describe("waitlist export", () => {
  it("refuses a visitor", async () => {
    expect((await app.request("/api/admin/waitlist")).status).toBe(401);
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("refuses a signed-in user who is not an admin", async () => {
    mocks.getSession.mockResolvedValue({ user: { role: "user" } });
    expect((await app.request("/api/admin/waitlist")).status).toBe(403);
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("gives an admin a CSV that no spreadsheet runs as a formula", async () => {
    mocks.getSession.mockResolvedValue({ user: { role: "admin" } });
    mocks.list.mockResolvedValue([
      {
        email: "+sum@example.test",
        locale: "ar",
        unsubscribeToken: "t-ar",
        createdAt: new Date("2026-01-02T03:04:05Z"),
      },
      {
        email: '-a"b@example.test',
        locale: null,
        unsubscribeToken: "t-none",
        createdAt: new Date("2026-01-03T00:00:00Z"),
      },
      {
        email: "=1@example.test",
        locale: "en",
        unsubscribeToken: "t-en",
        createdAt: new Date("2026-01-04T00:00:00Z"),
      },
    ]);
    // Exported from a preview address: the links still open the real site.
    const response = await app.request(
      "https://preview.test/api/admin/waitlist",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe(
      [
        "email,language,joined,unsubscribe_url",
        `"'+sum@example.test","ar","2026-01-02T03:04:05.000Z","https://yovlo.test/ar/waitlist/unsubscribe?token=t-ar"`,
        `"'-a""b@example.test","","2026-01-03T00:00:00.000Z","https://yovlo.test/en/waitlist/unsubscribe?token=t-none"`,
        `"'=1@example.test","en","2026-01-04T00:00:00.000Z","https://yovlo.test/en/waitlist/unsubscribe?token=t-en"`,
        "",
      ].join("\r\n"),
    );
  });
});

describe("waitlist unsubscribe", () => {
  it("never deletes on a GET", async () => {
    const response = await app.request(`${UNSUBSCRIBE}?token=${TOKEN}`);
    expect(response.status).toBe(404);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("deletes for the token in the body", async () => {
    const response = await leave({ token: TOKEN });
    expect(response.status).toBe(200);
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(TOKEN);
  });

  it("ignores a token in the URL, which the request log prints", async () => {
    const response = await leave({}, `${UNSUBSCRIBE}?token=${TOKEN}`);
    expect(response.ok).toBe(false);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("refuses a token that is not one", async () => {
    expect((await leave({ token: "1" })).ok).toBe(false);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("keeps the cross-site guard: no form post without an Origin", async () => {
    const response = await app.request(UNSUBSCRIBE, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `token=${TOKEN}`,
    });
    expect(response.status).toBe(403);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});

describe("waitlist daily cleanup", () => {
  it("deletes expired entries for the cron secret", async () => {
    const response = await cleanup("Bearer cron-secret");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.expire).toHaveBeenCalledOnce();
    expect(mocks.expireAttempts).toHaveBeenCalledOnce();
  });

  it.each([undefined, "Bearer wrong", "cron-secret", "Bearer cron-secret2"])(
    "refuses %s",
    async (authorization) => {
      expect((await cleanup(authorization)).status).toBe(401);
      expect(mocks.expire).not.toHaveBeenCalled();
      expect(mocks.expireAttempts).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, ""])(
    "refuses everyone when the secret is %j",
    async (secret) => {
      mocks.env.CRON_SECRET = secret;
      for (const authorization of ["Bearer ", `Bearer ${secret}`])
        expect((await cleanup(authorization)).status).toBe(401);
      expect(mocks.expire).not.toHaveBeenCalled();
      expect(mocks.expireAttempts).not.toHaveBeenCalled();
    },
  );
});
