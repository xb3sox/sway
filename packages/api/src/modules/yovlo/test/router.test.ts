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
        maxRetries?: number;
        providerOptions?: unknown;
        abortSignal?: AbortSignal;
      }) => Promise<{ text: string; finishReason?: string }>
    >(),
  save: vi.fn<(userId: string, data: unknown) => Promise<void>>(),
  remove: vi.fn<(userId: string) => Promise<void>>(),
  admit: vi.fn<() => Promise<boolean>>(),
  release: vi.fn<() => Promise<void>>(),
  failure: vi.fn<() => Promise<void>>(),
  hold: vi.fn<() => Promise<number | "used" | "busy" | "paused">>(),
  use: vi.fn<() => Promise<number | null>>(),
  drop: vi.fn<() => Promise<void>>(),
  giveBack: vi.fn<() => Promise<void>>(),
  left: vi.fn<() => Promise<number | null>>(),
  responses: vi.fn<(model: string) => string>(),
  env: {
    YOVLO_DRAFT_MODEL: "model-from-env",
    YOVLO_DRAFT_MAX_OUTPUT_TOKENS: 321,
    YOVLO_AUTOMATION: "on",
    YOVLO_PHOTO_OPENERS: "on",
    YOVLO_AUTOMATION_EU_UK: "off",
  },
}));

vi.mock("../queries", () => ({
  getYovloSnapshot: vi
    .fn<() => Promise<{ dates: never[] }>>()
    .mockResolvedValue({ dates: [] }),
  saveYovloSnapshot: mocks.save,
  deleteYovloSnapshot: mocks.remove,
  releaseDraft: mocks.release,
  countFailure: mocks.failure,
  holdFreeDraft: mocks.hold,
  countFreeDraft: mocks.use,
  dropFreeDraft: mocks.drop,
  releaseFreeDraft: mocks.giveBack,
  freeDraftsLeft: mocks.left,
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

const app = new Hono().route("/yovlo", yovloRouter).onError((error, c) =>
  c.json(
    {
      message: error.message,
      ...(error instanceof HttpException && { code: error.code }),
    },
    error instanceof HttpException
      ? (error.status as 401 | 403 | 409 | 429 | 503 | 504)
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

/** The switches as a visitor from `country` gets them (undefined: unknown). */
const flags = (country?: string) =>
  app.request("/yovlo/flags", {
    headers: country === undefined ? {} : { "x-vercel-ip-country": country },
  });

const SNAPSHOT = {
  goal: null,
  dates: [{ stage: "confirmed", at: 1, when: "Fri 8pm" }],
  activity: [{ kind: "sent", at: 2, via: "auto" }],
};

const draft = (more: object = {}, signal?: AbortSignal) =>
  app.request("/yovlo/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: "s", prompt: "p", ...more }),
    signal,
  });

/** Asked for by hand, by a panel that knows free drafts. */
const freeDraft = (signal?: AbortSignal) => draft({ free: true }, signal);

/** Like the real SDK: answers never, and ends when it is told to stop. */
const neverAnswers = ({ abortSignal }: { abortSignal?: AbortSignal }) =>
  new Promise<never>((_, reject) => {
    abortSignal?.addEventListener("abort", () => reject(abortSignal.reason));
  });

describe("yovlo router", () => {
  beforeEach(() => {
    mocks.user = { id: "u1" };
    mocks.plan = "free";
    mocks.generateText.mockReset().mockResolvedValue({ text: "hey" });
    mocks.admit.mockReset().mockResolvedValue(true);
    mocks.release.mockReset().mockResolvedValue();
    mocks.failure.mockReset().mockResolvedValue();
    mocks.hold.mockReset().mockResolvedValue(7);
    mocks.use.mockReset().mockResolvedValue(19);
    mocks.drop.mockReset().mockResolvedValue();
    mocks.left.mockReset().mockResolvedValue(20);
    mocks.responses.mockReset().mockReturnValue("model");
  });

  it("serves the kill switches to anyone, no user data", async () => {
    mocks.user = null;
    mocks.env.YOVLO_AUTOMATION = "off";
    const response = await flags("US");
    mocks.env.YOVLO_AUTOMATION = "on";
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      "yovlo-automation": false,
      "yovlo-automation-region": true,
      "yovlo-photo-openers": true,
    });
  });

  it.each([
    ["Germany", "DE", false],
    ["Norway (EEA)", "NO", false],
    ["Britain", "GB", false],
    ["Réunion (EU)", "RE", false],
    ["the US", "US", true],
    ["a lower-case code", " de ", false],
    ["no country", undefined, false],
    ["an empty country", "", false],
    ["a code that names no country", "XX", false],
    ["Tor's code", "T1", false],
  ])("offers automatic actions by country: %s", async (_, country, allowed) => {
    expect(await (await flags(country)).json()).toEqual({
      // Also off for versions that don't know the region answer yet.
      "yovlo-automation": allowed,
      "yovlo-automation-region": allowed,
      "yovlo-photo-openers": true,
    });
  });

  it("lets no cache keep one country's switches for another", async () => {
    for (const country of ["US", "DE", undefined]) {
      const { headers } = await flags(country);
      expect(headers.get("cache-control")).toBe("private, no-store");
      // Either would make Vercel's edge keep the answer anyway.
      expect(headers.get("cdn-cache-control")).toBeNull();
      expect(headers.get("vercel-cdn-cache-control")).toBeNull();
    }
    const [us, de] = [await flags("US"), await flags("DE")];
    expect(await us.json()).not.toEqual(await de.json());
  });

  it("the owner can lift the country rule, not the kill switch", async () => {
    mocks.env.YOVLO_AUTOMATION_EU_UK = "on";
    const lifted: unknown = await (await flags("DE")).json();
    mocks.env.YOVLO_AUTOMATION = "off";
    const killed: unknown = await (await flags("DE")).json();
    mocks.env.YOVLO_AUTOMATION_EU_UK = "off";
    mocks.env.YOVLO_AUTOMATION = "on";
    expect(lifted).toMatchObject({
      "yovlo-automation": true,
      "yovlo-automation-region": true,
    });
    expect(killed).toMatchObject({ "yovlo-automation": false });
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
      freeDrafts: 20,
    });
  });

  it("offers free drafts without calling them a plan", async () => {
    const response = await app.request("/yovlo/cloud");
    // Installed panels go by `cloudAi`, Autopilot included: it stays no.
    expect(await response.json()).toMatchObject({
      cloudAi: false,
      freeDrafts: 20,
    });
  });
});

/** The provider answered with an error: normally not billed. */
const refused = () => Object.assign(new Error("down"), { statusCode: 500 });

describe("free drafts", () => {
  beforeEach(() => {
    mocks.user = { id: "u1" };
    mocks.plan = "free";
    mocks.generateText.mockReset().mockResolvedValue({ text: "hey" });
    mocks.admit.mockReset().mockResolvedValue(true);
    mocks.release.mockReset().mockResolvedValue();
    mocks.failure.mockReset().mockResolvedValue();
    mocks.hold.mockReset().mockResolvedValue(7);
    mocks.use.mockReset().mockResolvedValue(19);
    mocks.drop.mockReset().mockResolvedValue();
    mocks.giveBack.mockReset().mockResolvedValue();
  });

  it("counts one when an answer goes back, and says how many are left", async () => {
    const response = await freeDraft();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "hey", freeDrafts: 19 });
    expect(mocks.use).toHaveBeenCalledExactlyOnceWith("u1", 7);
    expect(mocks.drop).not.toHaveBeenCalled();
  });

  it("spends none on a request that doesn't ask for one (older panels, Autopilot)", async () => {
    expect((await draft()).status).toBe(403);
    expect(mocks.hold).not.toHaveBeenCalled();
  });

  it("never uses one while the plan pays", async () => {
    mocks.plan = "premium";
    const response = await freeDraft();
    expect(await response.json()).toEqual({ text: "hey" });
    expect(mocks.hold).not.toHaveBeenCalled();
    expect(mocks.use).not.toHaveBeenCalled();
  });

  it.each([
    ["used", 403, "error.forbidden"],
    ["busy", 429, "error.general"],
    ["paused", 429, "extension:ai.err.paused"],
  ] as const)(
    "refuses when they are %s, and asks no AI",
    async (why, status, code) => {
      mocks.hold.mockResolvedValue(why);
      const response = await freeDraft();
      expect(response.status).toBe(status);
      expect(await response.json()).toMatchObject({ code });
      expect(mocks.generateText).not.toHaveBeenCalled();
      expect(mocks.release).toHaveBeenCalledOnce();
    },
  );

  it("keeps the daily and monthly limits, and holds nothing over them", async () => {
    mocks.admit.mockResolvedValue(false);
    expect((await freeDraft()).status).toBe(429);
    expect(mocks.hold).not.toHaveBeenCalled();
  });

  it("holds nothing for a malformed request", async () => {
    const response = await draft({ free: true, prompt: "" });
    expect(response.status).toBe(400);
    expect(mocks.hold).not.toHaveBeenCalled();
  });

  it.each([
    ["an empty answer", { text: " \n" }],
    ["a refused answer", { text: "I can", finishReason: "content-filter" }],
  ])("costs nothing for %s", async (_, answer) => {
    mocks.generateText.mockResolvedValue(answer);
    const response = await freeDraft();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "" });
    expect(mocks.use).not.toHaveBeenCalled();
    expect(mocks.drop).toHaveBeenCalledExactlyOnceWith(7);
  });

  it("asks the AI once, never again by itself", async () => {
    await freeDraft();
    expect(mocks.generateText.mock.calls[0]?.[0].maxRetries).toBe(0);
    mocks.plan = "premium";
    await freeDraft();
    expect(mocks.generateText.mock.calls[1]?.[0].maxRetries).toBeUndefined();
  });

  it("is a try when the AI fails after it may have billed us", async () => {
    mocks.generateText.mockRejectedValue(new Error("the line broke"));
    expect((await freeDraft()).status).toBe(503);
    expect(mocks.use).not.toHaveBeenCalled();
    expect(mocks.drop).toHaveBeenCalledExactlyOnceWith(7);
    expect(mocks.giveBack).not.toHaveBeenCalled();
    expect(mocks.failure).toHaveBeenCalledOnce();
  });

  it("costs nothing, not even a try, when the AI refuses", async () => {
    mocks.generateText.mockRejectedValue(refused());
    expect((await freeDraft()).status).toBe(503);
    expect(mocks.use).not.toHaveBeenCalled();
    expect(mocks.giveBack).toHaveBeenCalledExactlyOnceWith(7);
    expect(mocks.drop).not.toHaveBeenCalled();
    // The ceiling on such failures.
    expect(mocks.failure).toHaveBeenCalledOnce();
  });

  it("is a try after all when the failure can't be counted", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.generateText.mockRejectedValue(refused());
    mocks.failure.mockRejectedValue(new Error("no database"));
    expect((await freeDraft()).status).toBe(503);
    expect(mocks.giveBack).not.toHaveBeenCalled();
    expect(mocks.drop).toHaveBeenCalledExactlyOnceWith(7);
  });

  it.each([
    ["three options", { text: '{"options":["Hey?","Hi?"]}' }],
    ["a cut-off list with a whole option", { text: '{"options":["Hey?","Hi' }],
  ])("counts what the panel can show of options: %s", async (_, answer) => {
    mocks.generateText.mockResolvedValue(answer);
    const response = await draft({ free: true, json: true });
    expect(await response.json()).toEqual({ ...answer, freeDrafts: 19 });
  });

  it.each([
    ["options cut off in the first one", true, '{"options":["Hey, wha'],
    ["options that are none", true, "Here are three options:"],
    ["a refusal", true, "Unfortunately, I can't help with that request."],
    ["a reply cut off in the middle", false, "Which trail was"],
  ])("doesn't count %s", async (_, json, text) => {
    mocks.generateText.mockResolvedValue({ text, finishReason: "length" });
    const response = await draft({ free: true, json });
    expect(await response.json()).toEqual({ text: "" });
    expect(mocks.use).not.toHaveBeenCalled();
    expect(mocks.drop).toHaveBeenCalledExactlyOnceWith(7);
  });

  it("gives no answer when it can't be counted", async () => {
    mocks.use.mockResolvedValue(null);
    const response = await freeDraft();
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("hey");
  });

  it.each(["free", "premium"] as const)(
    "gives up on a slow AI after 30 seconds and stops the request (%s)",
    async (plan) => {
      mocks.plan = plan;
      const timeout = vi
        .spyOn(AbortSignal, "timeout")
        .mockImplementation((ms) => {
          const stop = new AbortController();
          setTimeout(
            () => stop.abort(new DOMException("slow", "TimeoutError")),
            ms / 1000,
          );
          return stop.signal;
        });
      mocks.generateText.mockImplementation(neverAnswers);
      const response = await freeDraft();
      expect(timeout).toHaveBeenCalledExactlyOnceWith(30_000);
      timeout.mockRestore();
      expect(response.status).toBe(504);
      expect(mocks.generateText.mock.calls[0]?.[0].abortSignal?.aborted).toBe(
        true,
      );
      expect(mocks.release).toHaveBeenCalledOnce();
      expect(mocks.use).not.toHaveBeenCalled();
      // It may be billed: a try, not given back at once.
      expect(mocks.drop).toHaveBeenCalledTimes(plan === "free" ? 1 : 0);
      expect(mocks.giveBack).not.toHaveBeenCalled();
    },
  );

  it("stops the AI and costs nothing when the panel goes away", async () => {
    const panel = new AbortController();
    mocks.generateText.mockImplementation((options) => {
      setTimeout(() => panel.abort());
      return neverAnswers(options);
    });
    await freeDraft(panel.signal);
    expect(mocks.generateText.mock.calls[0]?.[0].abortSignal?.aborted).toBe(
      true,
    );
    expect(mocks.use).not.toHaveBeenCalled();
    expect(mocks.drop).toHaveBeenCalledExactlyOnceWith(7);
    // Still in the daily and monthly limits: the AI was asked.
    expect(mocks.release).not.toHaveBeenCalled();
  });

  it("costs nothing when the panel left just before the answer", async () => {
    const panel = new AbortController();
    mocks.generateText.mockImplementation(() => {
      panel.abort();
      return Promise.resolve({ text: "hey" });
    });
    await freeDraft(panel.signal);
    expect(mocks.use).not.toHaveBeenCalled();
    expect(mocks.drop).toHaveBeenCalledOnce();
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
