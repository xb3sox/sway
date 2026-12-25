import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Our own auth server against a real, throwaway Postgres (TEST_DATABASE_URL,
 * migrated). Skipped when unset.
 */
const testDatabase = process.env.TEST_DATABASE_URL;
if (testDatabase) process.env.DATABASE_URL = testDatabase;
vi.stubEnv("BETTER_AUTH_SECRET", "a-secret-for-tests-only-0123456789");

vi.mock("@workspace/email/server", () => ({
  sendEmail: () => Promise.resolve(),
}));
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
  ...(await import("../../server")),
});

const MALFORMED = {
  "half a character": "/\ud800",
  "the other half": "/a\udc00b",
  NUL: "/\u0000",
  "a very long one": `/${"a".repeat(5000)}`,
};

const FIELDS = [
  "callbackURL",
  "errorCallbackURL",
  "newUserCallbackURL",
  "redirectTo",
];

const ROUTES = [
  "sign-up/email",
  "sign-in/email",
  "sign-in/magic-link",
  "sign-in/social",
  "send-verification-email",
  "request-password-reset",
];

describe.skipIf(!testDatabase)("malformed callbacks", () => {
  const prefix = `callback-test-${Date.now()}`;
  let app: Awaited<ReturnType<typeof load>>;

  // Only loads the whole server, which a cold CI runner needs time for.
  beforeAll(async () => {
    app = await load();
  }, 60_000);

  afterAll(async () => {
    const { db, like, schema } = app;
    await db.delete(schema.user).where(like(schema.user.email, `${prefix}%`));
  });

  const read = async (request: Request) => {
    const response = await app.auth.handler(request);
    return {
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
    };
  };

  const post = (path: string, email: string, extra: object = {}) =>
    read(
      new Request(`${ORIGIN}/api/auth/${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: ORIGIN,
        },
        body: JSON.stringify({
          email,
          password: PASSWORD,
          name: "Test",
          provider: "google",
          ...extra,
        }),
      }),
    );

  it.each(
    Object.entries(MALFORMED).flatMap(([name, value]) =>
      FIELDS.map((field) => [name, field, value] as const),
    ),
  )("get one answer in a body, before any lookup: %s, %s", async (...args) => {
    const [name, field, value] = args;
    const known = `${prefix}-${name.length}-${field}@example.test`;
    await post("sign-up/email", known);
    const { internalAdapter } = await app.auth.$context;
    const lookup = vi.spyOn(internalAdapter, "findUserByEmail");

    const answers: Awaited<ReturnType<typeof post>>[] = [];
    for (const path of ROUTES) {
      for (const email of [known, `new-${known}`]) {
        answers.push(await post(path, email, { [field]: value }));
      }
    }
    expect(answers[0]).toMatchObject({
      status: 403,
      body: expect.stringContaining("INVALID_CALLBACK_URL"),
    });
    expect(answers).toEqual(answers.map(() => answers[0]));
    expect(lookup).not.toHaveBeenCalled();
    lookup.mockRestore();
  });

  it.each(FIELDS)("are refused in a query: %s", async (field) => {
    for (const path of ["verify-email", "magic-link/verify"]) {
      for (const value of ["%2F%00", `/${"a".repeat(5000)}`]) {
        const { status, body } = await read(
          new Request(
            `${ORIGIN}/api/auth/${path}?token=x&${field}=${value}&${field}=%2F`,
          ),
        );
        expect(status).toBe(403);
        expect(body).toContain("INVALID_CALLBACK_URL");
      }
    }
  });

  it("leaves a good one alone, in any language", async () => {
    const callbackURL = "/es/panel?próximo=مرحبا 😀";
    const email = `${prefix}-good@example.test`;
    expect((await post("sign-up/email", email, { callbackURL })).status).toBe(
      200,
    );
  });
});
