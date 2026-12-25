import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Our own auth server against a real, throwaway Postgres (TEST_DATABASE_URL,
 * migrated; CI starts one). Only the mail and the payment provider are faked.
 * Skipped when unset.
 */
const testDatabase = process.env.TEST_DATABASE_URL;
if (testDatabase) process.env.DATABASE_URL = testDatabase;
vi.stubEnv("BETTER_AUTH_SECRET", "a-secret-for-tests-only-0123456789");

const sendEmail = vi.hoisted(() =>
  vi.fn<(mail: { variables: { url: string } }) => Promise<void>>(() =>
    Promise.resolve(),
  ),
);
vi.mock("@workspace/email/server", () => ({ sendEmail }));
// The limits have their own tests, which count every row.
vi.mock("../email-budget", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  claimNetworkRequest: () => Promise.resolve(true),
  claimMailbox: () => Promise.resolve(true),
  claimDailyEmail: () => Promise.resolve(true),
}));
/** What Stripe knows, which our database may not know yet. */
const stripe = vi.hoisted(() => ({
  open: new Set<string>(),
  subscriptions: new Map<string, { externalId: string; status: string }[]>(),
  /** Runs when the open checkout pages of a customer are closed. */
  onClose: vi.fn<(customer: string) => void>(),
  cancelled: [] as string[],
}));
vi.mock("@workspace/billing-web/server", () => ({
  provider: "stripe",
  closeCheckouts: (customer: string) => {
    stripe.onClose(customer);
    stripe.open.delete(customer);
    return Promise.resolve();
  },
  listSubscriptions: (customer: string) =>
    Promise.resolve(stripe.subscriptions.get(customer) ?? []),
  cancelSubscription: (id: string) => {
    stripe.cancelled.push(id);
    return Promise.resolve();
  },
}));

const ORIGIN = "http://localhost:3000";
const PASSWORD = "a-long-password";

const load = async () => ({
  ...(await import("@workspace/db")),
  schema: await import("@workspace/db/schema"),
  ...(await import("@workspace/db/server")),
  ...(await import("../../server")),
});

describe.skipIf(!testDatabase)("an account that must stay for now", () => {
  const prefix = `deletion-test-${Date.now()}`;
  let count = 0;
  let app: Awaited<ReturnType<typeof load>>;

  // Only loads the whole server, which a cold CI runner needs time for.
  beforeAll(async () => {
    app = await load();
  }, 60_000);

  afterAll(async () => {
    const { db, like, schema } = app;
    await db
      .delete(schema.customer)
      .where(like(schema.customer.id, `${prefix}%`));
    await db
      .delete(schema.organization)
      .where(like(schema.organization.id, `${prefix}%`));
    await db.delete(schema.user).where(like(schema.user.email, `${prefix}%`));
  });

  const send = (path: string, init: RequestInit = {}) =>
    app
      .handleAuth(new Request(new URL(`/api/auth/${path}`, ORIGIN), init))
      .then(({ response }) => response);

  const post = (path: string, body: object, cookie = "") =>
    send(path, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, cookie },
      body: JSON.stringify(body),
    });

  const signIn = async (email: string) => {
    const response = await post("sign-in/email", { email, password: PASSWORD });
    return {
      status: response.status,
      cookie: response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(";")[0])
        .join("; "),
    };
  };

  /** A confirmed account with a password, signed in. */
  const createAccount = async (values: object = {}) => {
    const { db, eq, schema } = app;
    const email = `${prefix}-${count++}@example.test`;
    await post("sign-up/email", { email, password: PASSWORD, name: "Test" });
    const [user] = await db
      .update(schema.user)
      .set({ emailVerified: true, ...values })
      .where(eq(schema.user.email, email))
      .returning();
    if (!user) throw new Error("The account was not created");
    return { id: user.id, email, cookie: (await signIn(email)).cookie };
  };

  const stored = async (userId: string) => {
    const { db, eq, schema } = app;
    return {
      user: await db
        .select()
        .from(schema.user)
        .where(eq(schema.user.id, userId)),
      sessions: await db
        .select()
        .from(schema.session)
        .where(eq(schema.session.userId, userId)),
      accounts: await db
        .select()
        .from(schema.account)
        .where(eq(schema.account.userId, userId)),
    };
  };

  /** Each reason to keep an account, and how to end it. */
  const REASONS = {
    organization: async (userId: string) => {
      const { db, eq, schema } = app;
      const id = `${prefix}-${count++}`;
      await db
        .insert(schema.organization)
        .values({ id, name: "Test", slug: id, createdAt: new Date() });
      await db.insert(schema.member).values({
        id,
        organizationId: id,
        userId,
        role: "owner",
        createdAt: new Date(),
      });
      return () =>
        db.delete(schema.organization).where(eq(schema.organization.id, id));
    },
    subscription: async (userId: string) => {
      const { db, eq, schema } = app;
      const id = `${prefix}-${count++}`;
      await db.insert(schema.customer).values({
        id,
        referenceId: userId,
        externalId: id,
        provider: "stripe",
      });
      await db.insert(schema.subscription).values({
        id,
        customerId: id,
        externalId: id,
        variantId: "test",
        status: "active",
        store: "stripe",
        periodStartsAt: new Date(),
        periodEndsAt: new Date(Date.now() + 86_400_000),
      });
      return () => db.delete(schema.customer).where(eq(schema.customer.id, id));
    },
  };

  const STATUSES = [
    ["active", true],
    ["trialing", true],
    ["past_due", true],
    ["unpaid", true],
    ["paused", true],
    ["incomplete", true],
    ["canceled", false],
    ["incomplete_expired", false],
  ] as const;

  /** Someone who has paid, or tried to: the database's side of it. */
  const addCustomer = async (
    referenceId: string,
    status?: (typeof STATUSES)[number][0],
  ) => {
    const { db, schema } = app;
    const id = `${prefix}-${count++}`;
    await db
      .insert(schema.customer)
      .values({ id, referenceId, externalId: id, provider: "stripe" });
    if (status) {
      await db.insert(schema.subscription).values({
        id,
        customerId: id,
        externalId: id,
        variantId: "test",
        status,
        store: "stripe",
        periodStartsAt: new Date(),
        periodEndsAt: new Date(Date.now() + 86_400_000),
      });
    }
    return id;
  };

  const createOrganization = async (userId: string) => {
    const { db, schema } = app;
    const id = `${prefix}-${count++}`;
    const createdAt = new Date();
    await db
      .insert(schema.organization)
      .values({ id, name: "Test", slug: id, createdAt });
    await db
      .insert(schema.member)
      .values({ id, organizationId: id, userId, role: "owner", createdAt });
    return id;
  };

  const organizationExists = async (id: string) => {
    const { db, eq, schema } = app;
    const rows = await db
      .select()
      .from(schema.organization)
      .where(eq(schema.organization.id, id));
    return rows.length > 0;
  };

  type Account = Awaited<ReturnType<typeof createAccount>>;

  const askForLink = async ({ cookie }: Account) => {
    sendEmail.mockClear();
    await post("delete-user", { callbackURL: "/auth/deleted" }, cookie);
    // The confirmation from signing up can still be on its way.
    return vi.waitFor(() => {
      const links = sendEmail.mock.calls.map(([mail]) => mail.variables.url);
      const link = links.find((url) => url.includes("/delete-user/"));
      expect(link).toBeDefined();
      return new URL(link ?? "");
    });
  };

  /** Each way to remove an account. The last call must not need a new link. */
  const PATHS = {
    "the emailed link": async (account: Account) => {
      const { pathname, search } = await askForLink(account);
      return () =>
        send(`${pathname.replace("/api/auth/", "")}${search}`, {
          headers: { accept: "text/html", cookie: account.cookie },
        });
    },
    "the emailed link, from an app": async (account: Account) => {
      const { pathname, search } = await askForLink(account);
      return () =>
        send(`${pathname.replace("/api/auth/", "")}${search}`, {
          headers: { accept: "application/json", cookie: account.cookie },
        });
    },
    "the confirm button": async (account: Account) => {
      const token = (await askForLink(account)).searchParams.get("token");
      return () => post("delete-user", { token }, account.cookie);
    },
    "an admin": async ({ id }: Account) => {
      const { cookie } = await createAccount({ role: "admin" });
      return () => post("admin/remove-user", { userId: id }, cookie);
    },
    "a guest": async ({ id, email }: Account) => {
      const { db, eq, schema } = app;
      await db
        .update(schema.user)
        .set({ isAnonymous: true })
        .where(eq(schema.user.id, id));
      const { cookie } = await signIn(email);
      return () => post("delete-anonymous-user", {}, cookie);
    },
  };

  for (const [reason, block] of Object.entries(REASONS)) {
    for (const [path, prepare] of Object.entries(PATHS)) {
      it(`keeps everything (${reason}, ${path}), and goes once it may`, async () => {
        const account = await createAccount();
        const unblock = await block(account.id);
        const remove = await prepare(account);
        const before = await stored(account.id);
        expect(before.sessions.length).toBeGreaterThan(0);
        expect(before.accounts).toHaveLength(1);

        const response = await remove();
        const problem = response.headers.get("location");
        if (problem) {
          expect(problem).toBe(
            "/auth/error?link=delete-account&reason=blocked",
          );
        } else {
          expect(response.status).toBeGreaterThanOrEqual(400);
        }
        expect(await stored(account.id)).toEqual(before);
        expect((await signIn(account.email)).status).toBe(200);

        await unblock();
        expect((await remove()).status).toBeLessThan(400);
        expect(await stored(account.id)).toEqual({
          user: [],
          sessions: [],
          accounts: [],
        });
      });
    }

    it(`keeps a guest who signs in to another account (${reason})`, async () => {
      const guest = await createAccount({ isAnonymous: true });
      const unblock = await block(guest.id);
      const before = await stored(guest.id);

      const signInAs = async (email: string) =>
        (
          await post(
            "sign-in/email",
            { email, password: PASSWORD },
            guest.cookie,
          )
        ).status;

      expect(await signInAs((await createAccount()).email)).toBe(200);
      expect(await stored(guest.id)).toEqual(before);

      await unblock();
      expect(await signInAs((await createAccount()).email)).toBe(200);
      expect((await stored(guest.id)).user).toEqual([]);
    });
  }

  describe.each(STATUSES)("a subscription that is %s", (status, isKept) => {
    it(`${isKept ? "keeps" : "lets go of"} the account`, async () => {
      for (const path of ["the emailed link", "an admin"] as const) {
        const account = await createAccount();
        const remove = await PATHS[path](account);
        await addCustomer(account.id, status);
        await remove();
        expect((await stored(account.id)).user).toHaveLength(isKept ? 1 : 0);
      }
    });

    it(`${isKept ? "keeps" : "lets go of"} the organization`, async () => {
      const { id: userId, cookie } = await createAccount();
      const organizationId = await createOrganization(userId);
      await addCustomer(organizationId, status);
      const response = await post(
        "organization/delete",
        { organizationId },
        cookie,
      );
      expect(response.status).toBe(isKept ? 400 : 200);
      if (isKept) {
        expect(await response.json()).toMatchObject({
          code: "organization:error.openSubscription",
        });
      }
      expect(await organizationExists(organizationId)).toBe(isKept);
    });
  });

  it("lets an account go that only bought something once", async () => {
    const { db, schema } = app;
    const account = await createAccount();
    const remove = await PATHS["the emailed link"](account);
    const customerId = await addCustomer(account.id);
    await db.insert(schema.order).values({
      id: customerId,
      customerId,
      externalId: customerId,
      variantId: "test",
      status: "succeeded",
      store: "stripe",
    });
    await remove();
    expect((await stored(account.id)).user).toEqual([]);
  });

  describe("a checkout that finishes meanwhile", () => {
    it("closes the open payment pages before the account goes", async () => {
      const account = await createAccount();
      const remove = await PATHS["the emailed link"](account);
      const customer = await addCustomer(account.id);
      stripe.open.add(customer);
      await remove();
      expect(stripe.open.has(customer)).toBe(false);
      expect((await stored(account.id)).user).toEqual([]);
    });

    it("keeps the account when Stripe already has a subscription", async () => {
      const account = await createAccount();
      const remove = await PATHS["the emailed link"](account);
      const customer = await addCustomer(account.id);
      stripe.subscriptions.set(customer, [
        { externalId: "sub_new", status: "trialing" },
      ]);
      await remove();
      expect((await stored(account.id)).user).toHaveLength(1);
      expect(stripe.cancelled).not.toContain("sub_new");
    });

    it("keeps everything when Stripe does not answer", async () => {
      const account = await createAccount();
      const remove = await PATHS["the emailed link"](account);
      await addCustomer(account.id);
      stripe.onClose.mockImplementationOnce(() => {
        throw new Error("Stripe is down");
      });
      const before = await stored(account.id);
      await remove();
      expect(await stored(account.id)).toEqual(before);
    });

    it.each(["the emailed link", "an admin"] as const)(
      "never stops halfway when Stripe fails later (%s)",
      async (path) => {
        const account = await createAccount();
        const remove = await PATHS[path](account);
        const customer = await addCustomer(account.id);
        // Answers once, then fails while the rows are still going.
        let asked = 0;
        stripe.onClose.mockImplementation((id) => {
          if (id === customer && ++asked > 1) throw new Error("Stripe is down");
        });
        await remove();
        stripe.onClose.mockReset();
        const { user, sessions } = await stored(account.id);
        expect({ user, sessions }).toEqual({ user: [], sessions: [] });
      },
    );

    /** Stripe hears of the payment only once the row is gone. */
    const payOnceGone = (customer: string, isGone: () => Promise<boolean>) => {
      const id = `sub_late_${customer}`;
      const real = stripe.subscriptions.get.bind(stripe.subscriptions);
      const spy = vi.spyOn(stripe.subscriptions, "get");
      spy.mockImplementation((key) => {
        const answer = key === customer && isGone();
        return (
          answer
            ? answer.then((gone) =>
                gone ? [{ externalId: id, status: "trialing" }] : [],
              )
            : real(key)
        ) as ReturnType<typeof real>;
      });
      return { id, spy };
    };

    it("ends a subscription paid for while the account went", async () => {
      const account = await createAccount();
      const remove = await PATHS["the emailed link"](account);
      const customer = await addCustomer(account.id);
      const { id, spy } = payOnceGone(
        customer,
        async () => (await stored(account.id)).user.length === 0,
      );
      expect((await remove()).status).toBeLessThan(400);
      spy.mockRestore();
      expect((await stored(account.id)).user).toEqual([]);
      expect(stripe.cancelled).toContain(id);
    });

    it("ends a subscription paid for while the organization went", async () => {
      const { id: userId, cookie } = await createAccount();
      const organizationId = await createOrganization(userId);
      const customer = await addCustomer(organizationId);
      const { id, spy } = payOnceGone(
        customer,
        async () => !(await organizationExists(organizationId)),
      );
      const response = await post(
        "organization/delete",
        { organizationId },
        cookie,
      );
      spy.mockRestore();
      expect(response.status).toBe(200);
      expect(stripe.cancelled).toContain(id);
    });
  });

  it("doesn't stop someone else signing in after its session ended", async () => {
    const { db, eq, schema } = app;
    const kept = await createAccount();
    await REASONS.organization(kept.id);
    await db
      .update(schema.session)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.session.userId, kept.id));
    // Without the short-lived copy of the session, the row is read.
    const cookie = kept.cookie
      .split("; ")
      .filter((part) => !part.includes("session_data"))
      .join("; ");

    const { email } = await createAccount();
    const attempt = () =>
      post("sign-in/email", { email, password: PASSWORD }, cookie);
    // Better Auth gives no session while it clears the ended one; the next try does.
    expect((await attempt()).status).toBe(200);
    const response = await attempt();
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie().join()).toContain("session_token=");
    expect((await stored(kept.id)).accounts).toHaveLength(1);
  });

  it("keeps one that has no sessions or linked accounts left", async () => {
    const { db, eq, schema } = app;
    const { cookie } = await createAccount({ role: "admin" });
    const { id } = await createAccount();
    await REASONS.organization(id);
    await db.delete(schema.session).where(eq(schema.session.userId, id));
    await db.delete(schema.account).where(eq(schema.account.userId, id));
    const response = await post("admin/remove-user", { userId: id }, cookie);
    expect(response.status).toBe(400);
    expect((await stored(id)).user).toHaveLength(1);
  });

  it("tells only an admin that an account must stay", async () => {
    const { cookie } = await createAccount();
    const answers = await Promise.all(
      [true, false].map(async (isBlocked) => {
        const { id } = await createAccount();
        if (isBlocked) await REASONS.organization(id);
        const response = await post(
          "admin/remove-user",
          { userId: id },
          cookie,
        );
        return { status: response.status, body: await response.text() };
      }),
    );
    expect(answers[0]).toEqual(answers[1]);
    expect(answers[0]?.status).toBe(403);
  });

  it("still lets an admin sign a kept account out", async () => {
    const { cookie } = await createAccount({ role: "admin" });
    const { id } = await createAccount();
    await REASONS.organization(id);
    const response = await post(
      "admin/revoke-user-sessions",
      { userId: id },
      cookie,
    );
    expect(response.status).toBe(200);
    expect((await stored(id)).sessions).toEqual([]);
  });
});
