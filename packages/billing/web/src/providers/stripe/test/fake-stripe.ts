import { Stripe } from "stripe";

interface Session {
  id: string;
  customer: string;
  mode: string;
  status: "open" | "complete" | "expired";
  created: number;
  url: string;
  trialDays?: number;
}

interface Subscription {
  id: string;
  customer: string;
  status: string;
  trial_start: number | null;
}

const refuse = (message: string, code?: string) =>
  new Stripe.errors.StripeInvalidRequestError({
    message,
    code,
    type: "invalid_request_error",
  });

/** Like the SDK's lists: read page by page with `for await`. */
const toList = <T>(read: () => T[]) => ({
  async *[Symbol.asyncIterator]() {
    // Read when asked, like a request, not when the list is made.
    for (const item of await Promise.resolve(read())) yield item;
  },
});

/** The part of Stripe that sells subscriptions, in memory. */
export const createFakeStripe = () => {
  let count = 0;
  const sessions: Session[] = [];
  const subscriptions: Subscription[] = [];
  const portals: Stripe.BillingPortal.SessionCreateParams[] = [];

  const find = (id: string) => {
    const session = sessions.find((item) => item.id === id);
    if (!session) throw refuse("No such session", "resource_missing");
    return session;
  };

  const addSubscription = (
    customer: string,
    status: string,
    trial_start: number | null = null,
  ) => {
    const id = `sub_${++count}`;
    subscriptions.push({ id, customer, status, trial_start });
    return id;
  };

  return {
    sessions,
    subscriptions,
    portals,
    addSubscription,
    /** The person pays on a page they have open. */
    pay: (id: string) => {
      const session = find(id);
      if (session.status !== "open") return false;
      session.status = "complete";
      if (session.mode === "subscription") {
        addSubscription(
          session.customer,
          session.trialDays ? "trialing" : "active",
          session.trialDays ? 1_800_000_000 : null,
        );
      }
      return true;
    },
    sdk: {
      checkout: {
        sessions: {
          create: async (params: Stripe.Checkout.SessionCreateParams) => {
            await Promise.resolve();
            const id = `cs_${String(++count).padStart(3, "0")}`;
            const session: Session = {
              id,
              customer: params.customer ?? "",
              mode: params.mode ?? "",
              status: "open",
              // Whole seconds, as at Stripe: two pages can share one.
              created: 1_800_000_000,
              url: `https://stripe/${id}`,
              trialDays: params.subscription_data?.trial_period_days,
            };
            sessions.push(session);
            return session;
          },
          list: ({ customer, status }: Stripe.Checkout.SessionListParams) =>
            toList(() =>
              sessions.filter(
                (item) => item.customer === customer && item.status === status,
              ),
            ),
          retrieve: (id: string) => Promise.resolve(find(id)),
          expire: async (id: string) => {
            await Promise.resolve();
            const session = find(id);
            if (session.status !== "open") throw refuse("Not open");
            session.status = "expired";
            return session;
          },
        },
      },
      subscriptions: {
        list: ({ customer }: Stripe.SubscriptionListParams) =>
          toList(() =>
            subscriptions.filter((item) => item.customer === customer),
          ),
        cancel: async (id: string) => {
          await Promise.resolve();
          const subscription = subscriptions.find((item) => item.id === id);
          if (subscription) subscription.status = "canceled";
        },
      },
      billingPortal: {
        sessions: {
          create: async (params: Stripe.BillingPortal.SessionCreateParams) => {
            await Promise.resolve();
            const id = params.flow_data?.subscription_cancel?.subscription;
            portals.push(params);
            return { url: id ? "https://portal/cancel" : "https://portal" };
          },
        },
      },
      customers: { retrieve: (id: string) => Promise.resolve({ id }) },
    },
  };
};
