import { beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeStripe } from "./fake-stripe";

let fake = createFakeStripe();

vi.mock("../sdk", () => ({ stripe: () => fake.sdk }));
vi.mock("@workspace/billing/server", () => ({
  getCustomersByReferenceId: () =>
    Promise.resolve([{ id: "c1", externalId: "cus_1" }]),
  updateCustomer: vi.fn<() => void>(),
  upsertCustomer: vi.fn<() => void>(),
}));
vi.spyOn(console, "error").mockImplementation(() => undefined);

const { cancelSubscription, closeCheckouts, listSubscriptions } =
  await import("../live");
const { getBillingPortal } = await import("../customer");

const open = (customer: string, mode: "subscription" | "payment") =>
  fake.sdk.checkout.sessions.create({ customer, mode });

beforeEach(() => {
  fake = createFakeStripe();
});

describe("what Stripe says now", () => {
  it("closes the customer's open subscription pages, and only those", async () => {
    const mine = await open("cus_1", "subscription");
    const oneTime = await open("cus_1", "payment");
    const other = await open("cus_2", "subscription");
    await closeCheckouts("cus_1");
    expect([mine.status, oneTime.status, other.status]).toEqual([
      "expired",
      "open",
      "open",
    ]);
  });

  it("is fine with a page that was paid just before", async () => {
    const { id } = await open("cus_1", "subscription");
    const { expire } = fake.sdk.checkout.sessions;
    fake.sdk.checkout.sessions.expire = (session) => {
      fake.pay(id);
      return expire(session);
    };
    await closeCheckouts("cus_1");
    expect(await listSubscriptions("cus_1")).toHaveLength(1);
  });

  it("fails when a page stays open", async () => {
    await open("cus_1", "subscription");
    fake.sdk.checkout.sessions.expire = () =>
      Promise.reject(new Error("Stripe is down"));
    await expect(closeCheckouts("cus_1")).rejects.toThrow("Stripe is down");
  });

  it("lists every subscription with its status and trial", async () => {
    const id = fake.addSubscription("cus_1", "past_due", 1_800_000_000);
    fake.addSubscription("cus_1", "incomplete_expired");
    fake.addSubscription("cus_2", "active");
    expect(await listSubscriptions("cus_1")).toEqual([
      {
        externalId: id,
        status: "past_due",
        trialStartsAt: new Date(1_800_000_000_000),
      },
      {
        externalId: expect.any(String),
        status: "incomplete_expired",
        trialStartsAt: null,
      },
    ]);
  });

  it("cancels a subscription", async () => {
    const id = fake.addSubscription("cus_1", "trialing");
    await cancelSubscription(id);
    expect(fake.subscriptions[0]?.status).toBe("canceled");
  });
});

describe("the billing portal", () => {
  const portal = (cancelSubscriptionId?: string) =>
    getBillingPortal({
      referenceId: "u1",
      redirectUrl: "https://x",
      cancelSubscriptionId,
      user: { id: "u1", email: "a@b.co" },
    });

  it("opens the page that cancels the subscription", async () => {
    const id = fake.addSubscription("cus_1", "past_due");
    expect(await portal(id)).toEqual({ url: "https://portal/cancel" });
  });

  it("opens the overview for a subscription of someone else", async () => {
    const id = fake.addSubscription("cus_2", "past_due");
    expect(await portal(id)).toEqual({ url: "https://portal" });
    expect(fake.portals).toEqual([
      { customer: "cus_1", return_url: "https://x" },
    ]);
  });

  it("opens the overview without one", async () => {
    expect(await portal()).toEqual({ url: "https://portal" });
  });
});
