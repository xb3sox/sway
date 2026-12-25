import { beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeStripe } from "./fake-stripe";

interface Row {
  id: string;
  externalId: string;
  provider: string;
  subscriptions: {
    externalId: string;
    status: string;
    trialStartsAt: Date | null;
  }[];
}

/* Stripe and the database are both in memory. */
let fake = createFakeStripe();
let customers: Row[] = [];

const stripeCustomer = (): Row => ({
  id: "c1",
  externalId: "cus_1",
  provider: "stripe",
  subscriptions: [],
});

vi.mock("../env", () => ({
  env: { STRIPE_SECRET_KEY: "sk", STRIPE_WEBHOOK_SECRET: "whsec" },
}));
vi.mock("../sdk", () => ({ stripe: () => fake.sdk }));
vi.mock("@workspace/billing/server", () => ({
  getCustomerByExternalId: vi.fn<() => void>(),
  getCustomersByReferenceId: (_: string, { provider }: { provider: string }) =>
    Promise.resolve(customers.filter((row) => row.provider === provider)),
  getCustomersWithPurchasesByReferenceId: () => Promise.resolve(customers),
  getOrganizationBillableSeatsCount: vi.fn<() => void>(),
  referenceExists: () => Promise.resolve(true),
  updateCustomer: vi.fn<() => void>(),
  upsertCustomer: async (row: { externalId: string; provider: string }) => {
    await Promise.resolve();
    // As the unique index on (referenceId, provider).
    if (customers.some(({ provider }) => provider === row.provider)) {
      throw new Error("duplicate key value violates unique constraint");
    }
    customers.push({ ...stripeCustomer(), externalId: row.externalId });
    return customers;
  },
  upsertOrder: vi.fn<() => void>(),
  upsertSubscription: vi.fn<() => void>(),
}));
vi.spyOn(console, "error").mockImplementation(() => undefined);

const { checkout } = await import("../checkout");

const MONTH = "core_premium_recurring_month_flat";
const YEAR = "core_premium_recurring_year_flat";

const start = (id = MONTH) =>
  checkout({
    user: { id: "u1", email: "a@b.co" },
    referenceId: "u1",
    variant: { id },
    redirect: { success: "https://x/ok", cancel: "https://x/no" },
  });

const open = () => fake.sessions.filter(({ status }) => status === "open");
const lastSession = () => fake.sessions.at(-1);
const running = () =>
  fake.subscriptions.filter(
    ({ status }) => !["canceled", "incomplete_expired"].includes(status),
  );

const OPEN = { status: 409, code: "billing:error.subscriptionOpen" };

beforeEach(() => {
  fake = createFakeStripe();
  customers = [stripeCustomer()];
});

describe("one subscription at a time", () => {
  it.each(["active", "trialing", "past_due", "unpaid", "paused", "incomplete"])(
    "refuses a checkout while one is %s",
    async (status) => {
      fake.addSubscription("cus_1", status);
      await expect(start()).rejects.toMatchObject(OPEN);
      expect(open()).toEqual([]);
    },
  );

  it("refuses it while an app store plan is open", async () => {
    customers.push({
      id: "c2",
      externalId: "rc_1",
      provider: "revenuecat",
      subscriptions: [
        { externalId: "store_1", status: "active", trialStartsAt: null },
      ],
    });
    await expect(start()).rejects.toMatchObject(OPEN);
  });

  it.each(["canceled", "incomplete_expired"])(
    "allows it once the last one is %s",
    async (status) => {
      fake.addSubscription("cus_1", status);
      expect((await start()).url).toBe(open()[0]?.url);
    },
  );

  it("believes Stripe when our copy is late", async () => {
    const id = fake.addSubscription("cus_1", "canceled");
    customers[0]?.subscriptions.push({
      externalId: id,
      status: "active",
      trialStartsAt: null,
    });
    expect((await start()).url).toBeTruthy();
  });

  it("does not stop a one-time purchase", async () => {
    fake.addSubscription("cus_1", "active");
    expect((await start("core_premium_one_time_flat")).url).toBeTruthy();
  });
});

describe("one trial per customer", () => {
  it("gives the first subscription its trial", async () => {
    await start();
    expect(lastSession()?.trialDays).toBe(7);
  });

  it.each([MONTH, YEAR])(
    "charges from the first day after a trial (%s)",
    async (id) => {
      fake.addSubscription("cus_1", "canceled", 1_700_000_000);
      await start(id);
      expect(lastSession()?.trialDays).toBeUndefined();
    },
  );

  it("counts a trial from an app store", async () => {
    customers.push({
      id: "c2",
      externalId: "rc_1",
      provider: "revenuecat",
      subscriptions: [
        {
          externalId: "store_1",
          status: "canceled",
          trialStartsAt: new Date(0),
        },
      ],
    });
    await start();
    expect(lastSession()?.trialDays).toBeUndefined();
  });

  it("keeps the trial of someone who paid without one", async () => {
    fake.addSubscription("cus_1", "canceled");
    await start();
    expect(lastSession()?.trialDays).toBe(7);
  });
});

describe("two checkouts", () => {
  /** Everyone pays on every page they can still pay on. */
  const payAll = () => fake.sessions.map(({ id }) => fake.pay(id));

  it("closes the first page when a second one opens", async () => {
    await start();
    await start(YEAR);
    expect(payAll()).toEqual([false, true]);
    expect(running()).toHaveLength(1);
  });

  it.each([2, 3, 5])("leaves one page of %s at once", async (count) => {
    const results = await Promise.allSettled(
      Array.from({ length: count }, () => start()),
    );
    const refused = results.filter(({ status }) => status === "rejected");
    for (const result of refused) {
      expect(result).toMatchObject({
        reason: { status: 409, code: "billing:error.checkoutReplaced" },
      });
    }
    expect(open()).toHaveLength(1);
    payAll();
    expect(running()).toHaveLength(1);
  });

  it("leaves one customer when both are the first", async () => {
    customers = [];
    let created = 0;
    Object.assign(fake.sdk.customers, {
      create: () => Promise.resolve({ id: `cus_new_${++created}` }),
    });
    await Promise.allSettled([start(), start()]);
    expect(customers).toHaveLength(1);
    payAll();
    expect(running()).toHaveLength(1);
    expect(running()[0]?.customer).toBe(customers[0]?.externalId);
  });

  /** The first page is paid at the worst moment of the second checkout. */
  it.each(["list", "expire"] as const)(
    "refuses the second when the first is paid before %s",
    async (step) => {
      const { url } = await start();
      const first = fake.sessions.find((session) => session.url === url);
      const { sessions } = fake.sdk.checkout;
      const real = sessions[step] as (...args: unknown[]) => unknown;
      Object.assign(sessions, {
        [step]: (...args: unknown[]) => {
          if (first) fake.pay(first.id);
          return real(...args);
        },
      });
      await expect(start()).rejects.toMatchObject(OPEN);
      payAll();
      expect(running()).toHaveLength(1);
    },
  );

  it("has closed the first page before it opens the second", async () => {
    await start();
    const { create } = fake.sdk.checkout.sessions;
    fake.sdk.checkout.sessions.create = (params) => {
      expect(open()).toEqual([]);
      return create(params);
    };
    await start();
    expect(open()).toHaveLength(1);
  });

  it("gives no second trial when the first ended meanwhile", async () => {
    const real = fake.sdk.checkout.sessions.create;
    fake.sdk.checkout.sessions.create = async (params) => {
      fake.addSubscription("cus_1", "canceled", 1_700_000_000);
      return real(params);
    };
    await expect(start()).rejects.toMatchObject({ status: 409 });
    expect(open()).toEqual([]);
  });
});
