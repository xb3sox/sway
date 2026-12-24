import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HttpException } from "@workspace/shared/utils";

import type { BillingPlan } from "@workspace/billing";

const mocks = vi.hoisted(() => ({
  user: null as { id: string } | null,
  plan: "free" as BillingPlan,
  generateText:
    vi.fn<
      (options: {
        system: string;
        maxOutputTokens?: number;
        providerOptions?: unknown;
      }) => Promise<{ text: string }>
    >(),
  save: vi.fn<(userId: string, data: unknown) => Promise<void>>(),
  remove: vi.fn<(userId: string) => Promise<void>>(),
  admit: vi.fn<() => Promise<boolean>>(),
  responses: vi.fn<(model: string) => string>(),
  env: {
    YOVLO_DRAFT_MODEL: "model-from-env",
    YOVLO_DRAFT_MAX_OUTPUT_TOKENS: 321,
    YOVLO_AUTOMATION: "on",
    YOVLO_PHOTO_OPENERS: "on",
  },
}));

vi.mock("../queries", () => ({
  getYovloSnapshot: vi
    .fn<() => Promise<{ dates: never[] }>>()
    .mockResolvedValue({ dates: [] }),
  saveYovloSnapshot: mocks.save,
  deleteYovloSnapshot: mocks.remove,
  releaseDraft: vi.fn<() => Promise<void>>(),
  countFailure: vi.fn<() => Promise<void>>(),
  tooManyFailures: vi.fn<() => Promise<boolean>>(),
  admitDraft: mocks.admit,
}));

vi.mock("../../../env", () => ({ env: mocks.env }));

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

const { yovloRouter } = await import("../router");

const app = new Hono()
  .route("/yovlo", yovloRouter)
  .onError((error, c) =>
    c.json(
      { message: error.message },
      error instanceof HttpException
        ? (error.status as 401 | 403 | 409 | 429 | 503)
        : 500,
    ),
  );

/** The account the extension means; undefined: an older one, no header. */
const named = (account?: string) =>
  account === undefined ? undefined : { "X-Yovlo-Account": account };

const sync = (body: unknown, account?: string) =>
  app.request("/yovlo/sync", {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...named(account) },
    body: JSON.stringify(body),
  });

const unsync = (account?: string) =>
  app.request("/yovlo/sync", { method: "DELETE", headers: named(account) });

const SNAPSHOT = {
  goal: null,
  dates: [{ stage: "confirmed", at: 1, when: "Fri 8pm" }],
  activity: [{ kind: "sent", at: 2, via: "auto" }],
};

const draft = () =>
  app.request("/yovlo/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: "s", prompt: "p" }),
  });

describe("yovlo router", () => {
  beforeEach(() => {
    mocks.user = { id: "u1" };
    mocks.plan = "free";
    mocks.generateText.mockReset().mockResolvedValue({ text: "hey" });
    mocks.admit.mockReset().mockResolvedValue(true);
    mocks.responses.mockReset().mockReturnValue("model");
  });

  it("serves the kill switches to anyone, cacheable, no user data", async () => {
    mocks.user = null;
    mocks.env.YOVLO_AUTOMATION = "off";
    const response = await app.request("/yovlo/flags");
    mocks.env.YOVLO_AUTOMATION = "on";
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toMatch(/public/);
    expect(await response.json()).toEqual({
      "yovlo-automation": false,
      "yovlo-photo-openers": true,
    });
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

  it("puts YOVLO's own rules before the extension's prompt", async () => {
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

  it("does not charge the cap for an invalid draft body", async () => {
    mocks.plan = "premium";
    const response = await app.request("/yovlo/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system: "", prompt: "p" }),
    });
    expect(response.status).toBe(400);
    expect(mocks.admit).not.toHaveBeenCalled();
  });

  it("caps output tokens from env on every draft", async () => {
    mocks.plan = "premium";
    await draft();
    expect(mocks.generateText.mock.calls[0]?.[0]?.maxOutputTokens).toBe(321);
  });

  it("asks OpenAI not to store drafts", async () => {
    mocks.plan = "premium";
    await draft();
    expect(mocks.generateText.mock.calls[0]?.[0]?.providerOptions).toEqual({
      openai: { store: false },
    });
  });

  it("refuses a draft over the cap", async () => {
    mocks.plan = "premium";
    mocks.admit.mockResolvedValue(false);
    expect((await draft()).status).toBe(429);
    expect(mocks.generateText).not.toHaveBeenCalled();
  });

  it("says unavailable, not a bare 500, before migration 0017", async () => {
    mocks.plan = "premium";
    const missing = Object.assign(new Error("query failed"), {
      cause: { code: "42P01" },
    });
    mocks.admit.mockRejectedValueOnce(missing);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await draft()).status).toBe(503);
    expect(mocks.generateText).not.toHaveBeenCalled();
  });

  it("other database errors stay errors", async () => {
    mocks.plan = "premium";
    mocks.admit.mockRejectedValueOnce(new Error("connection refused"));
    expect((await draft()).status).toBe(500);
  });

  it.each([
    ["on", true],
    ["off", false],
    [undefined, false],
  ])(
    "tells the panel whether Plus is on sale (%s)",
    async (value, expected) => {
      vi.stubEnv("NEXT_PUBLIC_BILLING_PLUS_ON_SALE", value);
      const response = await app.request("/yovlo/cloud");
      vi.unstubAllEnvs();
      expect(await response.json()).toMatchObject({ plusOnSale: expected });
    },
  );

  it("reports cloud access per plan", async () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PLUS_ON_SALE", "off");
    mocks.plan = "premium";
    const response = await app.request("/yovlo/cloud");
    vi.unstubAllEnvs();
    expect(await response.json()).toEqual({
      plan: "premium",
      cloudAi: true,
      plusOnSale: false,
      hasOpenSubscription: false,
      hasEndedPlan: false,
    });
  });
});

describe("yovlo sync", () => {
  beforeEach(() => {
    mocks.user = { id: "u1" };
    mocks.save.mockReset().mockResolvedValue();
    mocks.remove.mockReset().mockResolvedValue();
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
    const withPlace = {
      ...SNAPSHOT,
      dates: [{ stage: "confirmed", at: 1, place: "Cafe" }],
    };
    expect((await sync(withPlace)).status).toBe(400);
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("needs a signed-in user", async () => {
    mocks.user = null;
    expect((await sync(SNAPSHOT)).status).toBe(401);
  });

  it("deletes the signed-in user's snapshot", async () => {
    expect((await unsync("u1")).status).toBe(200);
    expect(mocks.remove).toHaveBeenCalledWith("u1");
  });

  it("deletes nothing when the request was meant for another account", async () => {
    expect((await unsync("u2")).status).toBe(409);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  // An empty header counts as none.
  it.each([undefined, ""])(
    "still saves and deletes for older extensions, which name no account (%j)",
    async (account) => {
      expect((await sync(SNAPSHOT, account)).status).toBe(200);
      expect(mocks.save).toHaveBeenCalledWith("u1", SNAPSHOT);
      expect((await unsync(account)).status).toBe(200);
      expect(mocks.remove).toHaveBeenCalledWith("u1");
    },
  );

  it("takes only the snapshot in the body, never an account", async () => {
    expect((await sync({ ...SNAPSHOT, userId: "u1" })).status).toBe(400);
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("saves for the account the upload was meant for", async () => {
    expect((await sync(SNAPSHOT, "u1")).status).toBe(200);
    expect(mocks.save).toHaveBeenCalledWith("u1", SNAPSHOT);
  });

  it("saves nothing when the upload was meant for another account", async () => {
    expect((await sync(SNAPSHOT, "u2")).status).toBe(409);
    expect(mocks.save).not.toHaveBeenCalled();
  });
});
