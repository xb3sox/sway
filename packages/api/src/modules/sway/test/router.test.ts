import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HttpException } from "@workspace/shared/utils";

import type { BillingPlan } from "@workspace/billing";

const mocks = vi.hoisted(() => ({
  user: null as { id: string } | null,
  plan: "free" as BillingPlan,
  generateText:
    vi.fn<(options: { system: string }) => Promise<{ text: string }>>(),
  save: vi.fn<(userId: string, data: unknown) => Promise<void>>(),
  increment: vi.fn<() => Promise<number>>(),
  responses: vi.fn<(model: string) => string>(),
}));

vi.mock("../queries", () => ({
  getSwaySnapshot: vi
    .fn<() => Promise<{ dates: never[] }>>()
    .mockResolvedValue({ dates: [] }),
  saveSwaySnapshot: mocks.save,
  deleteSwaySnapshot: vi.fn<() => Promise<void>>(),
  incrementDraftCount: mocks.increment,
}));

vi.mock("../../../env", () => ({
  env: { SWAY_DRAFT_MODEL: "model-from-env" },
}));

vi.mock("../../../middleware", () => ({
  enforceAuth: async (
    c: { set: (key: string, value: unknown) => void },
    next: () => Promise<void>,
  ) => {
    if (!mocks.user)
      throw new HttpException(401, { code: "error.unauthorized" });
    c.set("user", mocks.user);
    await next();
  },
  // The real `validate` only adds localized messages on top of zValidator.
  validate: zValidator,
}));

vi.mock("@workspace/billing/server", () => ({
  getCustomersWithPurchasesByReferenceId: vi
    .fn<() => Promise<never[]>>()
    .mockResolvedValue([]),
}));

vi.mock("@workspace/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/billing")>()),
  getActivePlan: () => mocks.plan,
}));

vi.mock("@ai-sdk/openai", () => ({ openai: { responses: mocks.responses } }));
vi.mock("ai", () => ({ generateText: mocks.generateText }));

const { swayRouter } = await import("../router");

const app = new Hono()
  .route("/sway", swayRouter)
  .onError((error, c) =>
    c.json(
      { message: error.message },
      error instanceof HttpException ? (error.status as 401 | 403 | 429) : 500,
    ),
  );

const sync = (body: unknown) =>
  app.request("/sway/sync", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const SNAPSHOT = {
  goal: null,
  dates: [{ stage: "confirmed", at: 1, when: "Fri 8pm", place: "Cafe" }],
  activity: [{ kind: "sent", at: 2, via: "auto" }],
};

const draft = () =>
  app.request("/sway/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: "s", prompt: "p" }),
  });

describe("sway router", () => {
  beforeEach(() => {
    mocks.user = { id: "u1" };
    mocks.plan = "free";
    mocks.generateText.mockReset().mockResolvedValue({ text: "hey" });
    mocks.increment.mockReset().mockResolvedValue(1);
    mocks.responses.mockReset().mockReturnValue("model");
  });

  it("rejects signed-out drafts", async () => {
    mocks.user = null;
    expect((await draft()).status).toBe(401);
  });

  it("rejects drafts on the free plan", async () => {
    expect((await draft()).status).toBe(403);
    expect(mocks.generateText).not.toHaveBeenCalled();
  });

  it("drafts on premium", async () => {
    mocks.plan = "premium";
    const response = await draft();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "hey" });
  });

  it("puts SWAY's own rules before the extension's prompt", async () => {
    mocks.plan = "premium";
    await draft();
    const system = mocks.generateText.mock.calls[0]?.[0]?.system ?? "";
    expect(system).toMatch(/^You write short replies/);
    expect(system.endsWith("\n\ns")).toBe(true);
  });

  it("drafts with the model id from env", async () => {
    mocks.plan = "premium";
    await draft();
    expect(mocks.responses).toHaveBeenCalledWith("model-from-env");
  });

  it("refuses a draft over the cap", async () => {
    mocks.plan = "premium";
    mocks.increment.mockResolvedValue(61);
    expect((await draft()).status).toBe(429);
    expect(mocks.generateText).not.toHaveBeenCalled();
  });

  it("caps drafts per user across server instances", async () => {
    const { overLimit } = await import("../router");
    // One shared store (the database), two instances each counting into it.
    const store = new Map<string, number>();
    const increment = (userId: string, window: string, start: Date) => {
      const key = `${userId}:${window}:${start.getTime()}`;
      store.set(key, (store.get(key) ?? 0) + 1);
      return Promise.resolve(store.get(key) ?? 0);
    };
    const instanceA = (userId: string, now: number) =>
      overLimit(userId, now, increment);
    const instanceB = (userId: string, now: number) =>
      overLimit(userId, now, increment);

    const now = 1_000_000;
    for (let i = 0; i < 30; i++) {
      expect(await instanceA("cap", now + i)).toBe(false);
      expect(await instanceB("cap", now + i)).toBe(false);
    }
    // 60 drafts split over two instances: the 61st is refused on either.
    expect(await instanceA("cap", now + 61)).toBe(true);
    expect(await instanceB("other", now + 61)).toBe(false);
    // The burst window passes.
    expect(await instanceB("cap", now + 11 * 60_000)).toBe(false);
  });

  it("reports cloud access per plan", async () => {
    mocks.plan = "premium";
    const response = await app.request("/sway/cloud");
    expect(await response.json()).toEqual({ plan: "premium", cloudAi: true });
  });
});

describe("sway sync", () => {
  beforeEach(() => {
    mocks.user = { id: "u1" };
    mocks.save.mockReset().mockResolvedValue();
  });

  it("saves the signed-in user's snapshot", async () => {
    expect((await sync(SNAPSHOT)).status).toBe(200);
    expect(mocks.save).toHaveBeenCalledWith("u1", SNAPSHOT);
  });

  it("refuses names or chat text", async () => {
    const withName = {
      ...SNAPSHOT,
      activity: [{ kind: "sent", at: 2, name: "Sam" }],
    };
    expect((await sync(withName)).status).toBe(400);
    expect((await sync({ ...SNAPSHOT, chats: [] })).status).toBe(400);
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("needs a signed-in user", async () => {
    mocks.user = null;
    expect((await sync(SNAPSHOT)).status).toBe(401);
  });
});
