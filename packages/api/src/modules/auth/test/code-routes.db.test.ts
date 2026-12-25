import { randomBytes } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Against a real, throwaway Postgres (TEST_DATABASE_URL, migrated; CI starts
 * one). Skipped when unset; modules load only when it runs.
 */
const testDatabase = process.env.TEST_DATABASE_URL;
if (testDatabase) {
  Object.assign(process.env, {
    DATABASE_URL: testDatabase,
    SKIP_ENV_VALIDATION: "1",
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    BETTER_AUTH_URL: "http://localhost:3000",
    PRODUCT_NAME: "YOVLO",
    EMAIL_FROM: "hello@example.test",
  });
}

interface SentEmail {
  to: string;
  template: string;
  variables: Record<string, string>;
}

const sent = vi.hoisted(() => [] as SentEmail[]);

vi.mock("@workspace/email/server", () => ({
  sendEmail: (email: SentEmail) => {
    sent.push(email);
    return Promise.resolve();
  },
}));

const load = async () => ({
  ...(await import("@workspace/db")),
  ...(await import("@workspace/db/schema")),
  ...(await import("@workspace/db/server")),
  ...(await import("../router")),
});

const PASSWORD = "N3w-Pa$$w0rd!";
const RUN = Date.now();
let nextId = 0;

const call = async (path: string, body?: Record<string, unknown>) => {
  const { authRouter } = await load();
  const { Hono } = await import("hono");
  return new Hono()
    .basePath("/api")
    .route("/auth", authRouter)
    .onError(
      (error) =>
        new Response(error.message, {
          status: "status" in error ? Number(error.status) : 500,
        }),
    )
    .request(`http://localhost:3000/api/auth${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "x-forwarded-for": `10.1.${nextId++ % 250}.7`,
      },
      ...(body && { body: JSON.stringify(body) }),
    });
};

const emailTo = (email: string, template: string) =>
  vi.waitFor(() => {
    const found = sent.find(
      (item) => item.to === email && item.template === template,
    );
    if (!found) throw new Error(`No ${template} email yet`);
    return found.variables;
  });

const createAccount = async () => {
  const { db, eq, user } = await load();
  const email = `codes-${RUN}-${nextId++}@example.test`;
  const res = await call("/sign-up/email", {
    email,
    password: PASSWORD,
    name: "Sam",
  });
  expect(res.status).toBe(200);
  await db
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email));
  return email;
};

const getCodes = async (email: string) => {
  const { db, like, verification } = await load();
  return db
    .select()
    .from(verification)
    .where(like(verification.identifier, `%${email}%`));
};

// The first test loads every module.
vi.setConfig({ testTimeout: 30_000 });

describe.skipIf(!testDatabase)("sign-in code routes", () => {
  beforeEach(() => {
    sent.length = 0;
  });

  afterAll(async () => {
    const { db, like, user, verification } = await load();
    await db.delete(user).where(like(user.email, `codes-${RUN}-%`));
    await db
      .delete(verification)
      .where(like(verification.identifier, `%codes-${RUN}-%`));
  });

  it.each([
    "/email-otp/send-verification-otp",
    "/sign-in/email-otp",
    "/email-otp/check-verification-otp",
    "/email-otp/verify-email",
    "/email-otp/request-password-reset",
    "/forget-password/email-otp",
    "/email-otp/reset-password",
    "/email-otp/request-email-change",
    "/email-otp/change-email",
  ])("closes %s", async (path) => {
    const email = await createAccount();
    for (const spelling of [path, `${path}/`]) {
      const res = await call(spelling, {
        email,
        newEmail: email,
        otp: "000000",
        password: PASSWORD,
        type: "sign-in",
      });
      expect(res.status).toBe(404);
    }
    expect(await getCodes(email)).toEqual([]);
  });

  it.each([
    "sign-in",
    "email-verification",
    "forget-password",
    "change-email",
    undefined,
  ])("makes no code of type %s", async (type) => {
    const email = await createAccount();
    const res = await call("/email-otp/send-verification-otp", {
      email,
      type,
    });
    expect(res.status).toBe(404);
    expect(await getCodes(email)).toEqual([]);
  });

  it("still signs in with a link and a password", async () => {
    const email = await createAccount();

    await call("/sign-in/magic-link", { email });
    const link = new URL((await emailTo(email, "magic-link")).url!);
    const byLink = await call(`/magic-link/verify${link.search}`);
    expect(byLink.headers.getSetCookie().join()).toContain("session_token=");

    const byPassword = await call("/sign-in/email", {
      email,
      password: PASSWORD,
    });
    expect(byPassword.status).toBe(200);
  });

  it("still resets a password by link", async () => {
    const email = await createAccount();
    await call("/request-password-reset", { email });
    const { url } = await emailTo(email, "reset-password");
    const token = new URL(url!).pathname.split("/").at(-1);
    const newPassword = `${PASSWORD}2`;
    const reset = await call("/reset-password", { token, newPassword });
    expect(reset.status).toBe(200);
    const res = await call("/sign-in/email", { email, password: newPassword });
    expect(res.status).toBe(200);
  });
});
