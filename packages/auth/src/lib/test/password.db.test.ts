import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { PASSWORD_LENGTH } from "../schema";

/**
 * Our own auth server against a real, throwaway Postgres (TEST_DATABASE_URL,
 * as in `account-deletion.db.test.ts`). Skipped when unset.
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
vi.mock("@workspace/billing-web/server", () => ({}));

const ORIGIN = "http://localhost:3000";
const PASSWORD = "a-long-password";
const TOO_SHORT = "a".repeat(PASSWORD_LENGTH.min - 1);
const TOO_LONG = "a".repeat(PASSWORD_LENGTH.max + 1);

const load = async () => ({
  ...(await import("@workspace/db")),
  schema: await import("@workspace/db/schema"),
  ...(await import("@workspace/db/server")),
  ...(await import("../../server")),
});

describe.skipIf(!testDatabase)("passwords on the server", () => {
  const prefix = `password-test-${Date.now()}`;
  let count = 0;
  let app: Awaited<ReturnType<typeof load>>;

  // Only loads the whole server, which a cold CI runner needs time for.
  beforeAll(async () => {
    app = await load();
  }, 60_000);

  afterAll(async () => {
    const { db, like, schema } = app;
    await db.delete(schema.user).where(like(schema.user.email, `${prefix}%`));
  });

  const newEmail = () => `${prefix}-${count++}@example.test`;

  const post = async (path: string, body: object, cookie = "") => {
    const { response } = await app.handleAuth(
      new Request(new URL(`/api/auth/${path}`, ORIGIN), {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN, cookie },
        body: JSON.stringify(body),
      }),
    );
    const answer = (await response.json()) as Record<string, unknown>;
    return { response, status: response.status, answer };
  };

  const signUp = (email: string, password = PASSWORD) =>
    post("sign-up/email", { email, password, name: "Test" });

  const signIn = async (email: string, password = PASSWORD) => {
    const { response, status, answer } = await post("sign-in/email", {
      email,
      password,
    });
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    return { status, answer, cookie };
  };

  /** A confirmed account, signed in. */
  const createAccount = async (values: object = {}) => {
    const { db, eq, schema } = app;
    const email = newEmail();
    await signUp(email);
    const [user] = await db
      .update(schema.user)
      .set({ emailVerified: true, ...values })
      .where(eq(schema.user.email, email))
      .returning();
    if (!user) throw new Error("The account was not created");
    return { id: user.id, email, cookie: (await signIn(email)).cookie };
  };

  /** Every way to choose a password. */
  const WAYS = {
    "sign-up": (password: string) => signUp(newEmail(), password),
    reset: async (newPassword: string) => {
      const { email } = await createAccount();
      sendEmail.mockClear();
      await post("request-password-reset", { email, redirectTo: "/" });
      // Emails go out after the answer.
      const token = await vi.waitFor(() => {
        const links = sendEmail.mock.calls.map(([mail]) => mail.variables.url);
        const link = links.findLast((url) => url.includes("/reset-password/"));
        expect(link).toBeDefined();
        return new URL(link ?? "").pathname.split("/").at(-1);
      });
      return post("reset-password", { newPassword, token });
    },
    change: async (newPassword: string) => {
      const { cookie } = await createAccount();
      const body = { newPassword, currentPassword: PASSWORD };
      return post("change-password", body, cookie);
    },
    "admin set": async (newPassword: string) => {
      const { id, cookie } = await createAccount({ role: "admin" });
      return post(
        "admin/set-user-password",
        { newPassword, userId: id },
        cookie,
      );
    },
    "admin create": async (password: string) => {
      const { cookie } = await createAccount({ role: "admin" });
      return post(
        "admin/create-user",
        { email: newEmail(), password, name: "Test" },
        cookie,
      );
    },
  };

  const RULES = [
    {
      name: "too short",
      password: TOO_SHORT,
      result: { status: 400, answer: { code: "PASSWORD_TOO_SHORT" } },
    },
    {
      name: "too long",
      password: TOO_LONG,
      result: { status: 400, answer: { code: "PASSWORD_TOO_LONG" } },
    },
    {
      name: "long enough",
      password: "a".repeat(PASSWORD_LENGTH.min),
      result: { status: 200 },
    },
  ];

  // One password each: hashing is slow on purpose, and three accounts in one
  // test came close to its time limit.
  describe.each(Object.entries(WAYS))("one rule: %s", (_, choose) => {
    it.each(RULES)("$name", async ({ password, result }) => {
      expect(await choose(password)).toMatchObject(result);
    });
  });

  it("an older, shorter password still signs in, and can be changed", async () => {
    const { auth, db, eq, schema } = app;
    const { id, email } = await createAccount();
    const { password } = await auth.$context;
    await db
      .update(schema.account)
      .set({ password: await password.hash("old") })
      .where(eq(schema.account.userId, id));

    const { status, cookie } = await signIn(email, "old");
    expect(status).toBe(200);

    const body = { currentPassword: "old", newPassword: PASSWORD };
    expect((await post("change-password", body, cookie)).status).toBe(200);
    expect((await signIn(email)).status).toBe(200);
  });

  it("answers a wrong password and an unknown email the same", async () => {
    const { email } = await createAccount();
    const unconfirmed = newEmail();
    await signUp(unconfirmed);

    const wrong = await signIn(email, "not-the-password");
    expect(wrong).toMatchObject({
      status: 401,
      answer: { code: "INVALID_EMAIL_OR_PASSWORD" },
    });
    expect(await signIn(newEmail(), "not-the-password")).toEqual(wrong);
    expect(await signIn(unconfirmed, "not-the-password")).toEqual(wrong);
  });

  it("answers a sign-up the same for a new and a known email", async () => {
    const { email } = await createAccount();
    const shape = async (address: string) => {
      const { status, answer } = await signUp(address);
      const user = answer.user as Record<string, unknown>;
      return {
        status,
        keys: Object.keys(answer).sort(),
        user: Object.keys(user).sort(),
        verified: user.emailVerified,
      };
    };
    expect(await shape(email)).toEqual(await shape(newEmail()));
  });
});
