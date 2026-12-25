import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Our own auth server against a real, throwaway Postgres (TEST_DATABASE_URL,
 * migrated). Skipped when unset.
 */
const testDatabase = process.env.TEST_DATABASE_URL;
if (testDatabase) process.env.DATABASE_URL = testDatabase;
vi.stubEnv("BETTER_AUTH_SECRET", "a-secret-for-tests-only-0123456789");

interface Mail {
  to: string;
  template: string;
  variables: { url: string };
}
const sendEmail = vi.hoisted(() =>
  vi.fn<(mail: Mail) => Promise<void>>(() => Promise.resolve()),
);
vi.mock("@workspace/email/server", () => ({ sendEmail }));
// The limits have their own tests, which count every row.
vi.mock("../email-budget", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  claimNetworkRequest: () => Promise.resolve(true),
  claimMailbox: () => Promise.resolve(true),
  claimDailyEmail: () => Promise.resolve(true),
}));
vi.mock("@workspace/billing-web/server", () => ({}));

const ORIGIN = "http://localhost:3000";
const PASSWORD = "a-long-password";

const load = async () => ({
  ...(await import("@workspace/db")),
  schema: await import("@workspace/db/schema"),
  ...(await import("@workspace/db/server")),
  ...(await import("@workspace/shared/logger")),
  ...(await import("../../server")),
});

/** What may differ between any two sign-ups, reduced to its form. */
const getForm = (key: string, value: unknown) => {
  if (key === "id") return String(value).replace(/[a-zA-Z0-9]/g, "x");
  if (key === "email") return "email";
  // Made from the email when none was given.
  if (key === "name") {
    return String(value).replace(/^answer-test-\d+-\d+$/, "from the email");
  }
  return key === "createdAt" || key === "updatedAt"
    ? String(value).replace(/\d/g, "0")
    : value;
};

const getUser = (body: string) =>
  (JSON.parse(body) as { user?: Record<string, unknown> }).user;

describe.skipIf(!testDatabase)("sign-up answers", () => {
  const prefix = `answer-test-${Date.now()}`;
  let count = 0;
  let app: Awaited<ReturnType<typeof load>>;

  // Only loads the whole server, which a cold CI runner needs time for.
  beforeAll(async () => {
    app = await load();
  }, 60_000);

  const newEmail = () => `${prefix}-${count++}@example.test`;

  afterAll(async () => {
    const { db, like, schema } = app;
    await db.delete(schema.user).where(like(schema.user.email, `${prefix}%`));
  });

  const post = async (path: string, values: object) => {
    const response = await app.auth.handler(
      new Request(`${ORIGIN}/api/auth/${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: ORIGIN,
        },
        body: JSON.stringify(values),
      }),
    );
    const body = await response.text();
    return { response, body, user: getUser(body) };
  };

  const signUp = (email: string, extra: object = {}) =>
    post("sign-up/email", {
      email,
      password: PASSWORD,
      name: "Test",
      ...extra,
    });

  const signIn = (email: string, password = PASSWORD) =>
    post("sign-in/email", { email, password });

  /** Every email sent to an address, once those on their way are out. */
  const getMails = async (email: string) => {
    let count: number;
    do {
      count = sendEmail.mock.calls.length;
      await new Promise((resolve) => setTimeout(resolve, 500));
    } while (count !== sendEmail.mock.calls.length);
    return sendEmail.mock.calls
      .map(([mail]) => mail)
      .filter(({ to }) => to === email);
  };

  /** All a stranger can see, in the order it is sent. */
  const getVisible = ({
    response,
    body,
  }: Awaited<ReturnType<typeof signUp>>) => ({
    status: response.status,
    headers: [...response.headers],
    cookies: response.headers.getSetCookie(),
    body: JSON.stringify(JSON.parse(body), getForm),
  });

  const change = async (
    email: string,
    values: Partial<(typeof app)["schema"]["user"]["$inferInsert"]>,
  ) => {
    const { db, eq, schema } = app;
    await db
      .update(schema.user)
      .set(values)
      .where(eq(schema.user.email, email));
  };

  const KNOWN = {
    unconfirmed: { emailVerified: false },
    confirmed: { emailVerified: true },
    banned: {
      emailVerified: true,
      banned: true,
      banReason: "Spam",
      banExpires: new Date("2030-01-01"),
    },
    "an admin with everything set": {
      emailVerified: true,
      role: "admin",
      name: "Somebody else",
      image: "https://example.test/a.png",
      twoFactorEnabled: true,
      createdAt: new Date("2020-01-01"),
    },
  } as const;

  const EXTRAS = {
    "nothing extra": {},
    "a picture": { image: "https://example.test/b.png" },
    "an empty picture": { image: "" },
    "an empty name": { name: "" },
    "a name of spaces": { name: "  " },
    "spaces around the name": { name: " Test " },
    "a username": { username: "taken" },
    "fields we set": { banned: true, twoFactorEnabled: true, role: "" },
    "a role": { role: "admin" },
    "half a character": { name: "a\ud800", image: "\udc00" },
    "a name no database takes": { name: "a\u0000" },
    "a picture no database takes": { image: "a\u0000" },
  };

  for (const [known, values] of Object.entries(KNOWN)) {
    it.each(Object.entries(EXTRAS))(
      `are the same for a new email and one that is ${known}, with %s`,
      async (_, extra) => {
        const email = newEmail();
        await signUp(email);
        await change(email, values);

        const fresh = await signUp(newEmail(), extra);
        const taken = await signUp(email, extra);
        expect(getVisible(taken)).toEqual(getVisible(fresh));
      },
    );
  }

  it("name the default role, never the real one", async () => {
    const email = newEmail();
    const fresh = await signUp(email);
    await change(email, { role: "admin" });
    const taken = await signUp(email.toUpperCase());
    expect([fresh.user?.role, taken.user?.role]).toEqual(["user", "user"]);
    expect(taken.user?.email).toBe(email);
  });

  it("are current, with one moment for both dates", async () => {
    const email = newEmail();
    for (const answer of [await signUp(email), await signUp(email)]) {
      const created = Date.parse(String(answer.user?.createdAt));
      const updated = Date.parse(String(answer.user?.updatedAt));
      expect(Math.abs(Date.now() - created)).toBeLessThan(60_000);
      expect(Math.abs(updated - created)).toBeLessThan(10);
    }
  });

  it("are the same again after the account is deleted", async () => {
    const email = newEmail();
    await signUp(email);
    const taken = await signUp(email);
    const { db, eq, schema } = app;
    await db.delete(schema.user).where(eq(schema.user.email, email));
    expect(getVisible(await signUp(email))).toEqual(getVisible(taken));
  });

  it("are the same for a name somebody already has", async () => {
    const name = `${prefix}-name`;
    const first = await signUp(newEmail(), { name });
    expect(getVisible(await signUp(newEmail(), { name }))).toEqual(
      getVisible(first),
    );
  });

  it.each(Object.entries(KNOWN))(
    "are the same when three arrive at once, for one that is %s",
    async (_, values) => {
      const email = newEmail();
      await signUp(email);
      await change(email, values);

      const atOnce = async (address: string) =>
        (
          await Promise.all(
            [address, address.toUpperCase(), address].map((to) => signUp(to)),
          )
        ).map(getVisible);
      const taken = await atOnce(email);
      expect(taken.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect(await atOnce(newEmail())).toEqual(taken);
    },
  );

  it("leave no password when a second one comes in before the first is stored", async () => {
    const { auth, db, eq, schema } = app;
    const { internalAdapter } = await auth.$context;
    const linkAccount = internalAdapter.linkAccount.bind(internalAdapter);
    const started = vi.fn<() => void>();
    const slow = vi
      .spyOn(internalAdapter, "linkAccount")
      .mockImplementationOnce(async (account) => {
        started();
        await new Promise((resolve) => setTimeout(resolve, 700));
        return linkAccount(account);
      });

    const email = newEmail();
    const first = signUp(email);
    await vi.waitFor(() => expect(started).toHaveBeenCalled());
    const second = await signUp(email, { password: "another-password" });
    expect(getVisible(second)).toEqual(getVisible(await first));
    slow.mockRestore();

    await getMails(email);
    const passwords = await db
      .select({ id: schema.account.id })
      .from(schema.account)
      .innerJoin(schema.user, eq(schema.user.id, schema.account.userId))
      .where(eq(schema.user.email, email));
    expect(passwords).toEqual([]);
  });

  it("don't wait for each other forever when many arrive at once", async () => {
    const email = newEmail();
    const other = newEmail();
    const all = await Promise.all(
      Array.from({ length: 30 }, (_, i) => signUp(i % 3 ? email : other)),
    );
    expect(new Set(all.map(({ response }) => response.status))).toEqual(
      new Set([200]),
    );
  });

  it("stay an error, and are logged, when the database fails", async () => {
    const logged = vi.spyOn(app.logger, "error").mockReturnValue();
    const { internalAdapter } = await app.auth.$context;
    const failed = vi
      .spyOn(internalAdapter, "createUser")
      .mockRejectedValue(new Error("The database is down"));
    const { response, body } = await signUp(newEmail());
    expect(response.status).toBe(422);
    expect(body).toContain("FAILED_TO_CREATE_USER");
    expect(logged.mock.calls.flat().map(String).join(" ")).toMatch(
      /Failed to create user.*The database is down/s,
    );
    failed.mockRestore();
    logged.mockRestore();
  });

  describe("then signing in with the same password", () => {
    it.each(Object.entries(KNOWN))(
      "is the same for a new email and one that is %s",
      async (_, values) => {
        const known = newEmail();
        await signUp(known, { password: "the-real-password" });
        await change(known, values);
        const fresh = newEmail();
        await signUp(fresh);
        await signUp(known);

        const answer = await signIn(fresh);
        expect(answer.response.status).toBe(401);
        expect(getVisible(await signIn(known))).toEqual(getVisible(answer));
        expect(getVisible(await signIn(newEmail()))).toEqual(
          getVisible(answer),
        );
      },
    );

    it("sends the link again, once per interval, for that password only", async () => {
      const email = newEmail();
      await signUp(email);
      expect(await getMails(email)).toHaveLength(1);

      await signIn(email, "not-the-password");
      expect(await getMails(email)).toHaveLength(1);

      await signIn(email);
      await signIn(email);
      const mails = await getMails(email);
      expect(mails.map(({ template }) => template)).toEqual([
        "confirm-email",
        "confirm-email",
      ]);
    });

    it("doesn't wait for the email", async () => {
      const email = newEmail();
      await signUp(email);
      sendEmail.mockReturnValueOnce(new Promise(() => {}));
      expect((await signIn(email)).response.status).toBe(401);
      expect(await getMails(email)).toHaveLength(2);
    });

    it("leaves a way in for someone who signed up twice", async () => {
      const email = newEmail();
      await signUp(email);
      await signUp(email);
      // The second one takes the unproven password away.
      await getMails(email);
      await signIn(email);
      const before = await getMails(email);
      expect(before.map(({ template }) => template)).toEqual([
        "confirm-email",
        "existing-account",
      ]);

      await post("request-password-reset", { email, redirectTo: "/" });
      const reset = (await getMails(email)).at(-1)?.variables.url ?? "";
      const token = new URL(reset).pathname.split("/").at(-1);
      await post("reset-password", { newPassword: PASSWORD, token });
      await signIn(email);
      const link = (await getMails(email)).at(-1);
      expect(link?.template).toBe("confirm-email");

      const query = new URL(link?.variables.url ?? "").searchParams;
      await app.auth.handler(
        new Request(
          `${ORIGIN}/api/auth/verify-email?token=${query.get("token")}`,
        ),
      );
      expect((await signIn(email)).response.status).toBe(200);
    });
  });
});
