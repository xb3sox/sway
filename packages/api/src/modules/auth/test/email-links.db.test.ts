import { randomBytes } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as z from "zod";

/**
 * Against a real, throwaway Postgres (TEST_DATABASE_URL, migrated; CI starts
 * one). Skipped when unset; modules load only when it runs.
 */
const testDatabase = process.env.TEST_DATABASE_URL;
const SITE = "https://www.yovlo.test";
if (testDatabase) {
  Object.assign(process.env, {
    DATABASE_URL: testDatabase,
    // Links must not need it, and a test must not hide that.
    BETTER_AUTH_URL: "",
    SKIP_ENV_VALIDATION: "1",
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    NEXT_PUBLIC_URL: SITE,
    MOBILE_APP_SCHEME: "yovlo",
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

const withId = z.object({ id: z.string() });
const PASSWORD = "N3w-Pa$$w0rd!";
const RUN = Date.now();
let nextId = 0;

const APPLE = "https://appleid.apple.com/planted";
const PLANTED = "api/auth/verify-email?token=planted&callbackURL=/planted&x=1";

interface Attack {
  name: string;
  host?: string;
  headers: Record<string, string>;
  returnTo?: string;
}

/** What a stranger can put in a request that makes us send an email. */
const ATTACKS: Attack[] = [
  {
    name: "a planted link on our site",
    headers: { "x-url": `${SITE}/${PLANTED}` },
  },
  { name: "Apple's host", headers: { "x-url": APPLE }, returnTo: APPLE },
  { name: "the app's scheme", headers: { "x-url": `yovlo://${PLANTED}` } },
  {
    name: "a planted app origin",
    headers: { "expo-origin": "yovlo://planted" },
    returnTo: "yovlo://planted",
  },
  {
    name: "a foreign host",
    host: "https://evil.example",
    headers: {
      host: "evil.example",
      "x-forwarded-host": "evil.example",
      "x-forwarded-proto": "https",
    },
    returnTo: "https://evil.example/planted",
  },
  {
    name: "a way back into the API",
    headers: {},
    returnTo: "/en/api/auth/magic-link/verify?token=planted",
  },
];

interface CallOptions {
  body?: Record<string, unknown>;
  cookie?: string;
  attack?: Attack;
}

const call = async (path: string, options: CallOptions = {}) => {
  const { body, cookie, attack } = options;
  const { authRouter } = await load();
  const { Hono } = await import("hono");
  const host = attack?.host ?? SITE;

  const response = await new Hono()
    .basePath("/api")
    .route("/auth", authRouter)
    .onError(
      (error) =>
        new Response(error.message, {
          status: "status" in error ? Number(error.status) : 500,
        }),
    )
    .request(`${host}/api/auth${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `10.2.${nextId++ % 250}.7`,
        ...attack?.headers,
        origin: host,
        ...(cookie && { cookie }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
  return response;
};

const ask = async (path: string, options: CallOptions) => {
  const response = await call(path, options);
  expect([path, response.status, await response.clone().text()]).toEqual([
    path,
    200,
    expect.any(String),
  ]);
  return response;
};

const emailTo = (email: string, template: string) =>
  vi.waitFor(() => {
    const found = sent.find(
      (item) => item.to === email && item.template === template,
    );
    if (!found) throw new Error(`No ${template} email yet`);
    return found.variables;
  });

const newAddress = () => `links-${RUN}-${nextId++}@example.test`;

const signUp = (email: string, attack?: Attack, callbackURL = "/dashboard") =>
  ask("/sign-up/email", {
    attack,
    body: { email, password: PASSWORD, name: "Sam", callbackURL },
  });

const createAccount = async () => {
  const { db, eq, user } = await load();
  const email = newAddress();
  await signUp(email);
  await emailTo(email, "confirm-email");
  await db
    .update(user)
    // Only an admin may be allowed to create an organization.
    .set({ emailVerified: true, role: "admin" })
    .where(eq(user.email, email));
  sent.length = 0;
  return email;
};

const signIn = async (email: string, attack?: Attack) => {
  const response = await ask("/sign-in/email", {
    attack: attack?.host
      ? { name: "", host: attack.host, headers: {} }
      : undefined,
    body: { email, password: PASSWORD },
  });
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
};

/** What a link gives away. Ours has a token and nothing that was planted. */
const read = (link: string | undefined) => {
  const url = new URL(link ?? "");
  return {
    page: `${url.origin}${url.pathname}`.replace(/[\w-]{24}$/, "<token>"),
    returnTo: url.searchParams.get("callbackURL"),
    isPlanted: /planted|evil|apple|yovlo:|@/.test(decodeURIComponent(url.href)),
    hasToken: /[\w-]{24}/.test(
      url.searchParams.get("token") ?? url.pathname.split("/").at(-1) ?? "",
    ),
  };
};

const ours = (route: string, returnTo: string) => ({
  page: `${SITE}/api/auth/${route}`,
  returnTo,
  isPlanted: false,
  hasToken: true,
});

// The first hook loads every module, which takes long on a busy computer.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

describe.skipIf(!testDatabase)("the link in an email", () => {
  beforeEach(async () => {
    // The email limits have their own tests.
    const { db, emailLimit } = await load();
    await db.delete(emailLimit);
    sent.length = 0;
  });

  afterAll(async () => {
    const { db, like, organization, user } = await load();
    await db.delete(user).where(like(user.email, `links-${RUN}-%`));
    await db
      .delete(organization)
      .where(like(organization.slug, `links-${RUN}-%`));
  });

  describe.each<Attack>(ATTACKS)("with $name", (attack) => {
    const returnTo = attack.returnTo ?? "/dashboard";
    const kept = attack.returnTo ? "/" : "/dashboard";

    it("confirms a new account, on sign-up, resend and sign-in", async () => {
      const email = newAddress();
      await signUp(email, attack, returnTo);
      expect(read((await emailTo(email, "confirm-email")).url)).toEqual(
        ours("verify-email", kept),
      );

      sent.length = 0;
      await ask("/send-verification-email", {
        attack,
        body: { email, callbackURL: returnTo },
      });
      expect(read((await emailTo(email, "confirm-email")).url)).toEqual(
        ours("verify-email", kept),
      );

      sent.length = 0;
      await call("/sign-in/email", {
        attack,
        body: { email, password: PASSWORD, callbackURL: returnTo },
      });
      expect(read((await emailTo(email, "confirm-email")).url)).toEqual(
        ours("verify-email", kept),
      );
    });

    it("tells the owner about a sign-up with their email", async () => {
      const email = await createAccount();
      await signUp(email, attack, returnTo);
      expect(await emailTo(email, "existing-account")).toEqual({
        url: `${SITE}/auth/login`,
        resetUrl: `${SITE}/auth/password/forgot`,
      });
    });

    it("resets a password", async () => {
      const email = await createAccount();
      await ask("/request-password-reset", {
        attack,
        body: { email, redirectTo: attack.returnTo ?? "/auth/password/update" },
      });
      expect(read((await emailTo(email, "reset-password")).url)).toEqual(
        ours("reset-password/<token>", "/auth/password/update"),
      );
    });

    it("signs in with a link", async () => {
      const email = await createAccount();
      await ask("/sign-in/magic-link", {
        attack,
        body: {
          email,
          callbackURL: returnTo,
          newUserCallbackURL: returnTo,
          errorCallbackURL: returnTo,
        },
      });
      expect(read((await emailTo(email, "magic-link")).url)).toEqual(
        ours("magic-link/verify", kept),
      );
    });

    it("signs in with a code", async ({ skip }) => {
      const email = await createAccount();
      const response = await call("/email-otp/send-verification-otp", {
        attack,
        body: { email, type: "sign-in" },
      });
      skip(response.status === 404, "Codes are off");
      expect(response.status).toBe(200);
      expect((await emailTo(email, "sign-in-otp")).url).toBe(
        `${SITE}/auth/login`,
      );
    });

    it("changes an email: the old address, then the new one", async () => {
      const email = await createAccount();
      const newEmail = newAddress();
      await ask("/change-email", {
        attack,
        cookie: await signIn(email, attack),
        body: { newEmail, callbackURL: returnTo },
      });
      const { url } = await emailTo(email, "change-email");
      expect(read(url)).toEqual(ours("verify-email", kept));

      await call(`/verify-email${new URL(url ?? "").search}`, { attack });
      expect(read((await emailTo(newEmail, "confirm-email")).url)).toEqual(
        ours("verify-email", kept),
      );
    });

    it("deletes an account", async () => {
      const email = await createAccount();
      await ask("/delete-user", {
        attack,
        cookie: await signIn(email, attack),
        body: { callbackURL: returnTo },
      });
      expect(read((await emailTo(email, "delete-account")).url)).toEqual(
        ours("delete-user/callback", kept),
      );
    });

    it("invites someone", async () => {
      const cookie = await signIn(await createAccount(), attack);
      const invitee = newAddress();
      const created = await ask("/organization/create", {
        attack,
        cookie,
        body: { name: "Team", slug: `links-${RUN}-${nextId++}` },
      });
      const { id } = withId.parse(await created.json());
      const invited = await ask("/organization/invite-member", {
        attack,
        cookie,
        body: { email: invitee, role: "member", organizationId: id },
      });
      const invitation = withId.parse(await invited.json());
      const { url } = await emailTo(invitee, "organization-invitation");
      expect(url).toBe(
        `${SITE}/auth/join?${new URLSearchParams({ invitationId: invitation.id, email: invitee }).toString()}`,
      );
    });
  });

  it("is quick with a 100 KB return address", async () => {
    const email = await createAccount();
    const start = performance.now();
    await call("/sign-in/magic-link", {
      body: { email, callbackURL: "a".repeat(100_000) },
    });
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it("writes no address or token to the log", async () => {
    const { auth } = await import("@workspace/auth/server");
    const { logger } = await import("@workspace/shared/logger");
    const log = vi.spyOn(logger, "error").mockReturnValue();
    const context = await auth.$context;

    // The words Better Auth uses for a refused address.
    context.logger.error("Invalid callbackURL: https://a.test/b?token=s3cret");
    context.logger.error(
      "Failed to create user",
      new Error("insert\nparams: s3cret,sam@example.test"),
      { email: "sam@example.test" },
    );
    const lines = JSON.stringify(
      log.mock.calls
        .flat()
        .map((part) => (part instanceof Error ? part.message : part)),
    );
    log.mockRestore();

    expect(lines).toContain("Invalid callbackURL: https://a.test/b");
    expect(lines).toContain("Failed to create user");
    expect(lines).not.toMatch(/s3cret|sam@/);
  });

  it("works when it was asked for in the mobile app", async () => {
    const email = newAddress();
    await signUp(email, {
      name: "the app",
      headers: {
        "x-client-platform": "mobile",
        "expo-origin": "turbostarter://",
        "x-url": "turbostarter://dashboard/settings/account/email",
      },
    });
    const { url } = await emailTo(email, "confirm-email");
    expect(read(url)).toEqual(ours("verify-email", "/dashboard"));

    const response = await call(`/verify-email${new URL(url ?? "").search}`);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/dashboard");
    expect(response.headers.get("set-cookie")).toContain("session_token");
  });
});
