import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PaymentStatus, SubscriptionStatus } from "@workspace/billing";

/* Stripe is never called: the SDK, signature check and database are mocked. */
type Call = (...args: unknown[]) => Promise<unknown>;

const mocks = vi.hoisted(() => ({
  event: null as unknown,
  charges: { retrieve: vi.fn<Call>() },
  events: { retrieve: vi.fn<Call>() },
  disputes: { list: vi.fn<Call>() },
  invoicePayments: { list: vi.fn<Call>() },
  subscriptions: { retrieve: vi.fn<Call>(), cancel: vi.fn<Call>() },
  sessions: { list: vi.fn<Call>(), retrieve: vi.fn<Call>() },
  upsertOrder: vi.fn<Call>(),
  upsertSubscription: vi.fn<Call>(),
}));

vi.mock("../../env", () => ({
  env: { STRIPE_SECRET_KEY: "sk", STRIPE_WEBHOOK_SECRET: "whsec" },
}));
vi.mock("../event", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../event")>()),
  constructEvent: () => {
    if (mocks.event instanceof Error) throw mocks.event;
    return mocks.event;
  },
}));
vi.mock("../../sdk", () => ({
  stripe: () => ({
    charges: mocks.charges,
    events: mocks.events,
    disputes: mocks.disputes,
    invoicePayments: mocks.invoicePayments,
    subscriptions: mocks.subscriptions,
    checkout: { sessions: mocks.sessions },
  }),
}));
vi.mock("@workspace/billing/server", () => ({
  getCustomerByExternalId: (id: string) =>
    Promise.resolve(id === "cus_1" ? { id: "c1" } : null),
  upsertOrder: mocks.upsertOrder,
  upsertSubscription: mocks.upsertSubscription,
  getOrganizationBillableSeatsCount: vi.fn<Call>(),
}));

const { webhookHandler } = await import("../index");

const send = (type: string, object: unknown) => {
  mocks.event = { type, data: { object } };
  return webhookHandler(
    new Request("https://x/webhook", {
      method: "POST",
      headers: { "stripe-signature": "sig" },
      body: "{}",
    }),
  );
};

const CHARGE = {
  id: "ch_1",
  customer: "cus_1",
  payment_intent: "pi_1",
  refunded: true,
};

const subscription = (status: string) => ({
  id: "sub_1",
  status,
  items: {
    data: [
      {
        price: { id: "price_1" },
        current_period_start: 1,
        current_period_end: 2,
      },
    ],
  },
  trial_start: null,
  trial_end: null,
});

const paidBy = (kind: "subscription" | "order") => {
  mocks.invoicePayments.list.mockResolvedValue({
    data:
      kind === "subscription"
        ? [
            {
              invoice: {
                parent: { subscription_details: { subscription: "sub_1" } },
              },
            },
          ]
        : [],
  });
  mocks.sessions.list.mockResolvedValue({
    data:
      kind === "order"
        ? [
            {
              id: "cs_1",
              mode: "payment",
              line_items: { data: [{ price: { id: "price_once" } }] },
            },
          ]
        : [],
  });
};

describe("stripe webhook: refunds and disputes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.subscriptions.retrieve.mockResolvedValue(subscription("active"));
    mocks.subscriptions.cancel.mockImplementation(() => {
      mocks.subscriptions.retrieve.mockResolvedValue(subscription("canceled"));
      return Promise.resolve(subscription("canceled"));
    });
    mocks.charges.retrieve.mockResolvedValue(CHARGE);
  });

  it("cancels a fully refunded subscription and stores it canceled", async () => {
    paidBy("subscription");
    expect((await send("charge.refunded", CHARGE)).status).toBe(200);
    expect(mocks.invoicePayments.list).toHaveBeenCalledWith(
      expect.objectContaining({
        payment: { type: "payment_intent", payment_intent: "pi_1" },
      }),
    );
    expect(mocks.subscriptions.cancel).toHaveBeenCalledWith("sub_1");
    expect(mocks.upsertSubscription).toHaveBeenCalledWith(
      expect.objectContaining({
        externalId: "sub_1",
        status: SubscriptionStatus.CANCELED,
      }),
    );
  });

  it("marks a fully refunded one-time order failed", async () => {
    paidBy("order");
    expect((await send("charge.refunded", CHARGE)).status).toBe(200);
    expect(mocks.sessions.list).toHaveBeenCalledWith(
      expect.objectContaining({ payment_intent: "pi_1" }),
    );
    expect(mocks.upsertOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: "c1",
        externalId: "cs_1",
        variantId: "price_once",
        status: PaymentStatus.FAILED,
      }),
    );
    expect(mocks.subscriptions.cancel).not.toHaveBeenCalled();
  });

  it("keeps access on a partial refund", async () => {
    paidBy("subscription");
    await send("charge.refunded", { ...CHARGE, refunded: false });
    expect(mocks.subscriptions.cancel).not.toHaveBeenCalled();
    expect(mocks.upsertSubscription).not.toHaveBeenCalled();
    expect(mocks.upsertOrder).not.toHaveBeenCalled();
  });

  it("revokes on a dispute (chargeback)", async () => {
    paidBy("subscription");
    const response = await send("charge.dispute.created", {
      id: "dp_1",
      charge: "ch_1",
      status: "needs_response",
    });
    expect(response.status).toBe(200);
    expect(mocks.charges.retrieve).toHaveBeenCalledWith("ch_1");
    expect(mocks.subscriptions.cancel).toHaveBeenCalledWith("sub_1");
  });

  it("does not cancel twice when Stripe retries the event", async () => {
    paidBy("subscription");
    mocks.subscriptions.retrieve.mockResolvedValue(subscription("canceled"));
    await send("charge.refunded", CHARGE);
    expect(mocks.subscriptions.cancel).not.toHaveBeenCalled();
    expect(mocks.upsertSubscription).toHaveBeenCalledWith(
      expect.objectContaining({ status: SubscriptionStatus.CANCELED }),
    );
  });

  it.each(["charge.dispute.updated", "charge.dispute.funds_withdrawn"])(
    "revokes when an inquiry escalates (%s)",
    async (type) => {
      paidBy("subscription");
      await send(type, {
        id: "dp_2",
        charge: "ch_1",
        status: "needs_response",
      });
      expect(mocks.subscriptions.cancel).toHaveBeenCalledWith("sub_1");
    },
  );

  it.each(["won", "warning_under_review"])(
    "keeps access on a dispute update to %s",
    async (status) => {
      paidBy("subscription");
      await send("charge.dispute.updated", {
        id: "dp_2",
        charge: "ch_1",
        status,
      });
      expect(mocks.subscriptions.cancel).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["an inquiry", "warning_needs_response", PaymentStatus.SUCCEEDED],
    ["a chargeback", "needs_response", PaymentStatus.FAILED],
  ])(
    "a retried checkout with %s on its charge stores the right status",
    async (_, status, expected) => {
      mocks.disputes.list.mockResolvedValue({ data: [{ status }] });
      mocks.sessions.retrieve.mockResolvedValue({
        id: "cs_1",
        payment_status: "paid",
        line_items: { data: [{ price: { id: "price_once" } }] },
        payment_intent: {
          latest_charge: { id: "ch_1", refunded: false, disputed: true },
        },
      });
      await send("checkout.session.completed", {
        id: "cs_1",
        mode: "payment",
        customer: "cus_1",
      });
      expect(mocks.disputes.list).toHaveBeenCalledWith({ charge: "ch_1" });
      expect(mocks.upsertOrder).toHaveBeenCalledWith(
        expect.objectContaining({ status: expected }),
      );
    },
  );

  it("ignores a dispute inquiry", async () => {
    paidBy("subscription");
    await send("charge.dispute.created", {
      id: "dp_2",
      charge: "ch_1",
      status: "warning_needs_response",
    });
    expect(mocks.subscriptions.cancel).not.toHaveBeenCalled();
    expect(mocks.upsertSubscription).not.toHaveBeenCalled();
  });

  it("leaves Stripe alone for a customer it does not know", async () => {
    paidBy("subscription");
    const response = await send("charge.refunded", {
      ...CHARGE,
      customer: "cus_other",
    });
    expect(response.status).toBe(200);
    expect(mocks.subscriptions.cancel).not.toHaveBeenCalled();
  });

  it("a retried checkout event does not grant a refunded order again", async () => {
    mocks.sessions.retrieve.mockResolvedValue({
      id: "cs_1",
      payment_status: "paid",
      line_items: { data: [{ price: { id: "price_once" } }] },
      payment_intent: { latest_charge: CHARGE },
    });
    await send("checkout.session.completed", {
      id: "cs_1",
      mode: "payment",
      customer: "cus_1",
    });
    expect(mocks.upsertOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        externalId: "cs_1",
        status: PaymentStatus.FAILED,
      }),
    );
  });
});

describe("stripe webhook: existing events", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.subscriptions.retrieve.mockResolvedValue(subscription("past_due"));
  });

  it("rejects a request without a signature", async () => {
    await expect(
      webhookHandler(new Request("https://x/webhook", { method: "POST" })),
    ).rejects.toMatchObject({ status: 400 });
  });

  describe("a bad signature", () => {
    const post = (body: string) =>
      webhookHandler(
        new Request("https://x/webhook", {
          method: "POST",
          headers: { "stripe-signature": "sig" },
          body,
        }),
      ).catch((error: unknown) => error);
    const event = JSON.stringify({ id: "evt_1NG8Du2eZvKYlo2CUI79vXWy" });
    let now = 1_000_000;

    beforeEach(() => {
      mocks.event = new Error("bad signature");
      mocks.events.retrieve.mockReset();
      now += 60_000;
      vi.spyOn(Date, "now").mockImplementation(() => now);
    });
    afterEach(() => vi.restoreAllMocks());

    it("names a wrong secret when Stripe knows the event", async () => {
      mocks.events.retrieve.mockResolvedValue({ id: "evt" });

      expect(await post(event)).toMatchObject({
        status: 400,
        code: "billing:error.webhook.signatureInvalid",
        cause: { code: "webhook_secret_mismatch" },
      });
    });

    it.each([
      ["an event Stripe does not know", event],
      ["a body that is not JSON", "hello"],
      ["an id that is not an event", '{"id":"../customers"}'],
    ])("answers the same for %s, without a cause", async (_, body) => {
      mocks.events.retrieve.mockRejectedValue(new Error("No such event"));

      const error = await post(body);
      expect(error).toMatchObject({
        status: 400,
        code: "billing:error.webhook.signatureInvalid",
      });
      expect(error).not.toMatchObject({ cause: expect.anything() });
    });

    it("asks Stripe only now and then", async () => {
      mocks.events.retrieve.mockRejectedValue(new Error("No such event"));

      await Promise.all([post(event), post(event), post(event)]);
      expect(mocks.events.retrieve).toHaveBeenCalledOnce();
    });
  });

  it("rejects a bad signature", async () => {
    mocks.event = new Error("bad signature");
    await expect(
      webhookHandler(
        new Request("https://x/webhook", {
          method: "POST",
          headers: { "stripe-signature": "sig" },
          body: "{}",
        }),
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it.each([
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
  ])("stores the live subscription status on %s", async (type) => {
    await send(type, { id: "sub_1", customer: "cus_1" });
    // past_due is stored as is: no grace period (revoked at once).
    expect(mocks.upsertSubscription).toHaveBeenCalledWith(
      expect.objectContaining({
        externalId: "sub_1",
        status: SubscriptionStatus.PAST_DUE,
      }),
    );
  });

  it("syncs the subscription of a completed subscription checkout", async () => {
    await send("checkout.session.completed", {
      id: "cs_1",
      mode: "subscription",
      customer: "cus_1",
      subscription: "sub_1",
    });
    expect(mocks.upsertSubscription).toHaveBeenCalledWith(
      expect.objectContaining({ externalId: "sub_1" }),
    );
  });

  it("stores a paid one-time checkout as succeeded", async () => {
    mocks.sessions.retrieve.mockResolvedValue({
      id: "cs_1",
      payment_status: "paid",
      line_items: { data: [{ price: { id: "price_once" } }] },
      payment_intent: { latest_charge: { refunded: false, disputed: false } },
    });
    await send("checkout.session.completed", {
      id: "cs_1",
      mode: "payment",
      customer: "cus_1",
    });
    expect(mocks.upsertOrder).toHaveBeenCalledWith(
      expect.objectContaining({ status: PaymentStatus.SUCCEEDED }),
    );
  });

  it.each([
    ["no customer", { id: "cs_1", mode: "payment", customer: null }],
    ["an unknown customer", { id: "cs_1", mode: "payment", customer: "x" }],
  ])("refuses a checkout with %s", async (_, session) => {
    await expect(
      send("checkout.session.completed", session),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("refuses a checkout without a price", async () => {
    mocks.sessions.retrieve.mockResolvedValue({
      id: "cs_1",
      payment_status: "paid",
      line_items: { data: [] },
    });
    await expect(
      send("checkout.session.completed", {
        id: "cs_1",
        mode: "payment",
        customer: "cus_1",
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
