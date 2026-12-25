import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PaymentStatus, SubscriptionStatus } from "@workspace/billing";
import { HttpException } from "@workspace/shared/utils";

/*
 * Real plan logic (`getActivePlan`) over stored billing rows: only the
 * database read is mocked. Proves that lost or revoked purchases lose
 * YOVLO Cloud AI on both the draft route and the panel's plan check.
 */

const PREMIUM_MONTHLY = "core_premium_recurring_month_flat";
const PREMIUM_ONCE = "core_premium_one_time_flat";

interface Purchases {
  subscriptions: {
    status: SubscriptionStatus;
    variantId: string;
    trialEndsAt?: Date | null;
  }[];
  orders: { status: PaymentStatus; variantId: string }[];
}

const mocks = vi.hoisted(() => ({
  purchases: { subscriptions: [], orders: [] } as Purchases,
  generateText: vi.fn<() => Promise<{ text: string }>>(),
}));

vi.mock("../queries", () => ({
  getYovloSnapshot: vi.fn<() => Promise<null>>(),
  saveYovloSnapshot: vi.fn<() => Promise<void>>(),
  deleteYovloSnapshot: vi.fn<() => Promise<void>>(),
  releaseDraft: vi.fn<() => Promise<void>>(),
  countFailure: vi.fn<() => Promise<void>>(),
  tooManyFailures: vi.fn<() => Promise<boolean>>(),
  freeDraftsLeft: vi.fn<() => Promise<null>>().mockResolvedValue(null),
  admitDraft: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
}));

vi.mock("../../../env", () => ({
  env: {
    YOVLO_DRAFT_MODEL: "m",
    YOVLO_AUTOMATION: "on",
    YOVLO_PHOTO_OPENERS: "on",
  },
}));

vi.mock("../../../middleware", () => ({
  enforceAuth: async (
    c: { set: (key: string, value: unknown) => void },
    next: () => Promise<void>,
  ) => {
    c.set("user", { id: "u1" });
    await next();
  },
  validate: zValidator,
}));

vi.mock("@workspace/billing/server", () => ({
  getCustomersWithPurchasesByReferenceId: () =>
    Promise.resolve([{ id: "c1", entitlements: [], ...mocks.purchases }]),
}));

vi.mock("@ai-sdk/openai", () => ({ openai: { responses: () => "model" } }));
vi.mock("ai", () => ({ generateText: mocks.generateText }));

const { yovloRouter } = await import("../router");

const app = new Hono()
  .route("/yovlo", yovloRouter)
  .onError((error, c) =>
    c.json(
      { message: error.message },
      error instanceof HttpException ? (error.status as 403) : 500,
    ),
  );

const draft = () =>
  app.request("/yovlo/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: "s", prompt: "p" }),
  });

const cloud = async () =>
  (await app.request("/yovlo/cloud")).json() as Promise<{ cloudAi: boolean }>;

const subscribed = (
  status: SubscriptionStatus,
  trialEndsAt: Date | null = null,
): Purchases => ({
  subscriptions: [{ status, variantId: PREMIUM_MONTHLY, trialEndsAt }],
  orders: [],
});

const DAY = 86_400_000;

describe("yovlo Cloud AI entitlement", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PLUS_ON_SALE", "");
    mocks.generateText.mockReset().mockResolvedValue({ text: "hey" });
  });

  it("grants an active subscription", async () => {
    mocks.purchases = subscribed(SubscriptionStatus.ACTIVE);
    expect((await draft()).status).toBe(200);
    expect((await cloud()).cloudAi).toBe(true);
  });

  it("grants a trial that has not ended", async () => {
    mocks.purchases = subscribed(
      SubscriptionStatus.TRIALING,
      new Date(Date.now() + DAY),
    );
    expect((await draft()).status).toBe(200);
    expect((await cloud()).cloudAi).toBe(true);
  });

  it("grants a paid one-time order", async () => {
    mocks.purchases = {
      subscriptions: [],
      orders: [{ status: PaymentStatus.SUCCEEDED, variantId: PREMIUM_ONCE }],
    };
    expect((await draft()).status).toBe(200);
    expect((await cloud()).cloudAi).toBe(true);
  });

  it.each([
    [SubscriptionStatus.ACTIVE, true],
    [SubscriptionStatus.PAST_DUE, true],
    [SubscriptionStatus.UNPAID, true],
    [SubscriptionStatus.PAUSED, true],
    [SubscriptionStatus.CANCELED, false],
    [SubscriptionStatus.INCOMPLETE, false],
    [SubscriptionStatus.INCOMPLETE_EXPIRED, false],
  ])(
    "tells the panel whether a %s subscription needs managing",
    async (status, expected) => {
      mocks.purchases = subscribed(status);
      expect(await cloud()).toMatchObject({ hasOpenSubscription: expected });
    },
  );

  it.each([
    [SubscriptionStatus.CANCELED, true],
    [SubscriptionStatus.ACTIVE, false],
    [SubscriptionStatus.PAST_DUE, false],
    // The first payment never went through: there was no plan.
    [SubscriptionStatus.INCOMPLETE_EXPIRED, false],
  ])("tells the panel whether a %s plan ended", async (status, expected) => {
    mocks.purchases = subscribed(status);
    expect(await cloud()).toMatchObject({ hasEndedPlan: expected });
  });

  it("an old plan next to a new one has not ended", async () => {
    mocks.purchases = {
      subscriptions: [
        ...subscribed(SubscriptionStatus.CANCELED).subscriptions,
        ...subscribed(SubscriptionStatus.ACTIVE).subscriptions,
      ],
      orders: [],
    };
    expect(await cloud()).toMatchObject({ hasEndedPlan: false });
  });

  it.each<[string, Purchases]>([
    // Today's behavior: past_due revokes at once (no grace period).
    ["past_due", subscribed(SubscriptionStatus.PAST_DUE)],
    ["canceled", subscribed(SubscriptionStatus.CANCELED)],
    // Stripe ends an unpaid trial as paused, canceled or incomplete_expired.
    ["expired trial (paused)", subscribed(SubscriptionStatus.PAUSED)],
    [
      "expired trial (incomplete_expired)",
      subscribed(SubscriptionStatus.INCOMPLETE_EXPIRED),
    ],
    // A trial row whose end passed without the status update arriving.
    [
      "expired trial (stale trialing)",
      subscribed(SubscriptionStatus.TRIALING, new Date(Date.now() - DAY)),
    ],
    // Refunded/disputed subscription: the webhook cancels it.
    ["refunded subscription", subscribed(SubscriptionStatus.CANCELED)],
    [
      "refunded order",
      {
        subscriptions: [],
        orders: [{ status: PaymentStatus.FAILED, variantId: PREMIUM_ONCE }],
      },
    ],
  ])("revokes when %s", async (_, purchases) => {
    mocks.purchases = purchases;
    expect((await draft()).status).toBe(403);
    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(await cloud()).toEqual({
      plan: "free",
      cloudAi: false,
      plusOnSale: false,
      hasOpenSubscription: expect.any(Boolean) as boolean,
      hasEndedPlan: expect.any(Boolean) as boolean,
      freeDrafts: null,
    });
  });
});
