import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HttpException } from "@workspace/shared/utils";

import { originGuards } from "../../../lib/origins";

/**
 * Export and unsubscribe behind the real origin guards and admin middleware;
 * only the session and the database are faked.
 */
const mocks = vi.hoisted(() => {
  // The real middleware loads the auth env; no value of it is used here.
  process.env.SKIP_ENV_VALIDATION = "1";
  return {
    getSession: vi.fn<() => Promise<{ user: { role: string } } | null>>(),
    list: vi.fn<() => Promise<unknown[]>>(),
    remove: vi.fn<(token: string) => Promise<void>>(),
  };
});

vi.mock("@workspace/auth/server", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("../queries", () => ({
  listWaitlist: mocks.list,
  removeFromWaitlist: mocks.remove,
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
const UNSUBSCRIBE = `/api/waitlist/unsubscribe?token=${TOKEN}`;

/** What a mail provider sends for one-click: a form post, no Origin. */
const oneClick = (path: string) =>
  app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "List-Unsubscribe=One-Click",
  });

beforeEach(() => {
  mocks.getSession.mockReset().mockResolvedValue(null);
  mocks.remove.mockReset().mockResolvedValue();
  mocks.list.mockReset().mockResolvedValue([]);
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
        createdAt: new Date("2026-01-02T03:04:05Z"),
      },
      {
        email: '-a"b@example.test',
        locale: null,
        createdAt: new Date("2026-01-03T00:00:00Z"),
      },
      {
        email: "=1@example.test",
        locale: "en",
        createdAt: new Date("2026-01-04T00:00:00Z"),
      },
    ]);
    const response = await app.request("/api/admin/waitlist");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe(
      [
        "email,language,joined",
        `"'+sum@example.test","ar","2026-01-02T03:04:05.000Z"`,
        `"'-a""b@example.test","","2026-01-03T00:00:00.000Z"`,
        `"'=1@example.test","en","2026-01-04T00:00:00.000Z"`,
        "",
      ].join("\r\n"),
    );
  });
});

describe("waitlist unsubscribe", () => {
  it("never deletes on a GET: it sends the reader to the page", async () => {
    const response = await app.request(UNSUBSCRIBE);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      `/waitlist/unsubscribe?token=${TOKEN}`,
    );
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("deletes on the one-click post a mail provider sends", async () => {
    const response = await oneClick(UNSUBSCRIBE);
    expect(response.status).toBe(200);
    expect(mocks.remove).toHaveBeenCalledWith(TOKEN);
  });

  it("refuses a token that is not one", async () => {
    expect((await oneClick("/api/waitlist/unsubscribe?token=1")).status).toBe(
      422,
    );
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("keeps the cross-site guard on the other routes", async () => {
    expect((await oneClick("/api/waitlist")).status).toBe(403);
  });
});
