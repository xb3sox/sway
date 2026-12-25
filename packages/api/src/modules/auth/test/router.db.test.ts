import { randomBytes } from "node:crypto";
import { inspect } from "node:util";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type { MockInstance } from "vitest";

/**
 * Against a real, throwaway Postgres (TEST_DATABASE_URL, migrated; CI starts
 * one). Skipped when unset; modules load only when it runs.
 */
const testDatabase = process.env.TEST_DATABASE_URL;
const hasDb = !!testDatabase;
if (testDatabase) {
  Object.assign(process.env, {
    DATABASE_URL: testDatabase,
    SKIP_ENV_VALIDATION: "1",
    // The small connection pool of a deployed function.
    VERCEL: "1",
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    BETTER_AUTH_URL: "http://localhost:3000",
    NEXT_PUBLIC_URL: "http://localhost:3000",
    PRODUCT_NAME: "YOVLO",
    EMAIL_FROM: "hello@example.test",
    EMAIL_DAILY_LIMIT: "60",
    CONTACT_EMAIL: "owner@example.test",
  });
}

type EmailPool = "sign-up" | "sign-in";

interface SentEmail {
  to: string;
  template: string;
  variables: Record<string, string>;
}

const sent = vi.hoisted(() => [] as SentEmail[]);
const logged = vi.hoisted(() => [] as unknown[][]);
const background = vi.hoisted(() => [] as Promise<unknown>[]);
const failing = vi.hoisted(() => ({ templates: new Set<string>() }));

vi.mock("@vercel/functions", () => ({
  waitUntil: (task: Promise<unknown>) => void background.push(task),
}));
vi.mock("@workspace/email/server", () => ({
  sendEmail: (email: SentEmail) => {
    if (failing.templates.has(email.template)) {
      return Promise.reject(new Error("provider down"));
    }
    sent.push(email);
    return Promise.resolve();
  },
}));
vi.mock("@workspace/shared/logger", () => ({
  logger: {
    debug: vi.fn<() => void>(),
    info: vi.fn<() => void>(),
    warn: vi.fn<() => void>(),
    error: (...args: unknown[]) => void logged.push(args),
  },
}));

/** One server instance: its own modules, memory and database pool. */
const startInstance = async () => {
  vi.resetModules();
  const { authRouter } = await import("../router");
  const { onError } = await import("../../../utils/on-error");
  const { Hono } = await import("hono");
  const budget = await import("@workspace/auth/email-budget");
  const { auth } = await import("@workspace/auth/server");
  const { organizationRouter } = await import("../../organization/router");
  const app = new Hono<{ Variables: { locale: string } }>()
    .basePath("/api")
    .route("/auth", authRouter)
    .route("/organizations", organizationRouter);
  app.onError((error, c) => onError(error, c));
  return { app, auth, budget };
};

type Instance = Awaited<ReturnType<typeof startInstance>>;

const load = async () => ({
  ...(await import("@workspace/db")),
  ...(await import("@workspace/db/schema")),
  ...(await import("@workspace/db/server")),
});

const PASSWORD = "N3w-Pa$$w0rd!";
/** Emails a day in each of the two pools. */
const POOL = 30;
/** What one network can take of each in a day. */
const NETWORK = 10;
const OTP_ROUTE = "/email-otp/send-verification-otp";
const RUN = Date.now();
let nextId = 0;
const newEmail = () => `limit-${RUN}-${nextId++}@example.test`;
const newIp = () => `10.${nextId % 250}.${(nextId++ >> 8) % 250}.7`;

const read = async (res: Response) => ({
  status: res.status,
  body: (await res.text()).replace(/"timestamp":"[^"]+"/, "<time>"),
  headers: [...res.headers].filter(([name]) => name !== "date"),
});

/** The path of an emailed link, for `get`. */
const getLink = ({ variables }: SentEmail) => {
  const { pathname, search } = new URL(variables.url!);
  return `${pathname.replace("/api/auth", "")}${search}`;
};

/** A promise to resolve from outside. */
const createSignal = () => {
  let done: (() => void) | undefined;
  const promise = new Promise<void>((resolve) => {
    done = resolve;
  });
  return { promise, resolve: () => done?.() };
};

/** Emails go out after the answer: wait for them, and what they start. */
const settle = async () => {
  while (background.length > 0) {
    await Promise.allSettled(background.splice(0));
  }
};

vi.setConfig({ testTimeout: 30_000 });

describe.skipIf(!hasDb)("email limits across two instances", () => {
  let instances: [Instance, Instance];
  let turn = 0;
  /** Sign-in by code can be closed: everything else must work the same. */
  let hasCodes = true;

  /** Alternates between the instances. */
  const post = async (
    path: string,
    body: Record<string, unknown>,
    { ip = newIp(), cookie = "", locale = "en" } = {},
  ) =>
    instances[turn++ % 2]!.app.request(
      `http://localhost:3000/api/auth${path}`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          "x-real-ip": ip,
          "accept-language": locale,
          ...(cookie && { cookie }),
        },
        body: JSON.stringify(body),
      },
    );

  const get = async (path: string, cookie = "", accept = "*/*") =>
    instances[turn++ % 2]!.app.request(
      `http://localhost:3000/api/auth${path}`,
      {
        headers: { "x-real-ip": newIp(), accept, ...(cookie && { cookie }) },
      },
    );

  const sentTo = (email: string) => sent.filter(({ to }) => to === email);

  const setUsed = async (
    count: number,
    pools: readonly (EmailPool | `alert:${EmailPool}`)[] = [
      "sign-up",
      "sign-in",
    ],
  ) => {
    const { db, emailLimit, sql } = await load();
    const expiresAt = sql`now() + interval '1 hour'`;
    await db
      .insert(emailLimit)
      .values(pools.map((key) => ({ key, count, expiresAt })))
      .onConflictDoUpdate({
        target: emailLimit.key,
        set: { count, expiresAt },
      });
  };
  const getUsed = async (pool: EmailPool) => {
    const { db, emailLimit, eq } = await load();
    const [row] = await db
      .select()
      .from(emailLimit)
      .where(eq(emailLimit.key, pool));
    return row?.count ?? 0;
  };

  /** An hour passes: only what lasts to the end of the day stays. */
  const passHour = async () => {
    const { db, emailLimit, sql } = await load();
    await db
      .update(emailLimit)
      .set({ expiresAt: sql`now() - interval '1 s'` })
      .where(
        sql`${emailLimit.expiresAt} <= now() + interval '1 hour' and ${emailLimit.expiresAt} <> (date_trunc('day', now() at time zone 'utc') + interval '1 day') at time zone 'utc'`,
      );
  };

  /** Signing up counts too. */
  const resetCounts = async () => {
    const { db, emailLimit } = await load();
    await db.delete(emailLimit);
    sent.length = 0;
  };

  const createAccount = async ({
    role = "user",
    emailVerified = true,
  } = {}) => {
    const { db, eq, user } = await load();
    const email = newEmail();
    expect(
      (
        await post("/sign-up/email", {
          email,
          password: PASSWORD,
          name: "Sam",
        })
      ).status,
    ).toBe(200);
    await settle();
    await db
      .update(user)
      .set({ role, emailVerified })
      .where(eq(user.email, email));
    return email;
  };
  /** The answer to a sign-up, without what differs for every account. */
  const createAccountBody = async (
    email: string,
    extra: Record<string, unknown> = {},
  ) => {
    const res = await post("/sign-up/email", {
      email,
      password: PASSWORD,
      name: "Sam",
      ...extra,
    });
    await settle();
    // As text: the order of the keys tells too.
    return {
      status: res.status,
      body: (await res.text())
        .replaceAll(email, "<email>")
        .replaceAll(email.split("@")[0]!, "<name>")
        .replace(/"id":"[A-Za-z0-9]{32}"/, "<id>")
        .replace(/"timestamp":"[^"]+"/, "<time>")
        .replaceAll(/"\d{4}-[^"]+Z"/g, "<date>"),
    };
  };
  const signIn = async (email: string, ip = newIp()) => {
    const res = await post(
      "/sign-in/email",
      { email, password: PASSWORD },
      { ip },
    );
    expect(res.status).toBe(200);
    return res.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
  };

  beforeAll(async () => {
    instances = [await startInstance(), await startInstance()];
    hasCodes = !instances[0].auth.options.disabledPaths.some(
      (path) => path === OTP_ROUTE,
    );
  }, 120_000);

  beforeEach(async () => {
    const { db, emailLimit } = await load();
    await db.delete(emailLimit);
    sent.length = 0;
    failing.templates.clear();
  });

  afterAll(async () => {
    const { db, emailLimit, like, organization, user } = await load();
    await db.delete(emailLimit);
    await db
      .delete(organization)
      .where(like(organization.slug, `limit-${RUN}%`));
    await db.delete(user).where(like(user.email, `limit-${RUN}-%`));
  });

  const requestLink = (email: string, options?: Parameters<typeof post>[2]) =>
    post("/sign-in/magic-link", { email }, options);
  const requestCode = (email: string, options?: Parameters<typeof post>[2]) =>
    post(
      "/email-otp/send-verification-otp",
      { email, type: "sign-in" },
      options,
    );

  /** Every route that anyone can ask for an email to any address. */
  const getOpenRoutes = (email: string) =>
    [
      ["/sign-in/magic-link", { email }],
      ["/request-password-reset", { email }],
      ["/send-verification-email", { email }],
      ...(hasCodes ? [[OTP_ROUTE, { email, type: "sign-in" }] as const] : []),
    ] as const;

  it("limits one mailbox from one network, whatever its spelling", async () => {
    const ip = newIp();
    const email = newEmail();
    const [name, domain] = email.split("@");
    const statuses: number[] = [];
    for (const spelling of [
      email,
      email.toUpperCase(),
      `${name}+a@${domain}`,
      `${name}+b@${domain}`,
      email,
      `${name}+c@${domain}`,
    ]) {
      statuses.push((await requestLink(spelling, { ip })).status);
    }
    await settle();
    // Only the emails stop: the answer never says so.
    expect(statuses).toEqual([200, 200, 200, 200, 200, 200]);
    expect(sent).toHaveLength(4);
  });

  it("lets no stranger stop a person's own request while there is room", async () => {
    const email = await createAccount();
    const unconfirmed = await createAccount({ emailVerified: false });
    const requests = [
      ...getOpenRoutes(email).filter(([path]) => !path.startsWith("/send-")),
      ["/send-verification-email", { email: unconfirmed }],
      ["/sign-up/email", { email, password: PASSWORD, name: "Sam" }],
    ] as const;
    for (const [path, body] of requests) {
      await resetCounts();
      for (const ip of [newIp(), newIp(), newIp()]) {
        for (let i = 0; i < 6; i++) {
          await setUsed(0);
          await post(path, body, { ip });
        }
      }
      await settle();
      expect(sentTo(body.email).length).toBeGreaterThan(0);

      // From home, with no session from before.
      sent.length = 0;
      await setUsed(POOL - 1);
      expect((await post(path, body)).status).toBe(200);
      await settle();
      expect([path, sentTo(body.email).length]).toEqual([path, 1]);
    }
  });

  it("answers before it looks up the account", async () => {
    const email = await createAccount();
    const unconfirmed = await createAccount({ emailVerified: false });
    await resetCounts();
    const { db, sql } = await load();
    const released = createSignal();
    const locked = createSignal();
    const holder = db.transaction(async (tx) => {
      await tx.execute(sql`lock table "user" in access exclusive mode`);
      locked.resolve();
      await released.promise;
    });
    await locked.promise;
    const answers = Promise.all(
      [...getOpenRoutes(email), ...getOpenRoutes(unconfirmed)].map(
        async ([path, body]) =>
          (await post(path as string, body as Record<string, unknown>)).status,
      ),
    );
    const inTime = await Promise.race([
      answers,
      new Promise((resolve) => setTimeout(() => resolve("late"), 5000)),
    ]);
    released.resolve();
    await holder;
    expect(new Set(inTime as number[])).toEqual(new Set([200]));
    await settle();
    // Each but the confirmation of the confirmed account.
    expect(sent).toHaveLength(hasCodes ? 7 : 5);
  });

  it.each(["user", "account"])(
    "says so when a new %s can't be stored, and lets the person try again",
    async (table) => {
      const { db, eq, sql, user } = await load();
      const known = await createAccount();
      const email = newEmail();
      await resetCounts();
      await setUsed(POOL - 4);
      // The owner has had the day's alert, so it takes no place here.
      await setUsed(1, ["alert:sign-up"]);
      logged.length = 0;
      const ip = newIp();
      const signUp = (address: string) =>
        post(
          "/sign-up/email",
          { email: address, password: PASSWORD, name: "Sam" },
          { ip },
        );

      const name = sql.identifier(`fail_${RUN}_${table}`);
      const isTheirs =
        table === "user"
          ? sql`new.email = ${sql.raw(`'${email}'`)}`
          : sql`exists (select 1 from "user" where id = new.user_id and email = ${sql.raw(`'${email}'`)})`;
      await db.execute(
        sql`create function ${name}() returns trigger language plpgsql as $$ begin if ${isTheirs} then raise exception 'no room for ${sql.raw(email)}'; end if; return new; end $$`,
      );
      await db.execute(
        sql`create trigger ${name} before insert on ${sql.identifier(table)} for each row execute function ${name}()`,
      );
      try {
        for (let i = 0; i < 3; i++) {
          const res = await signUp(email);
          expect(res.status).toBe(503);
          expect(await res.json()).toMatchObject({
            code: "auth:error.emailUnavailable",
          });
        }
        await settle();
      } finally {
        await db.execute(sql`drop function ${name}() cascade`);
      }
      expect(sent).toEqual([]);
      // Each try counts: failing on purpose is no way to ask for free.
      expect(await getUsed("sign-up")).toBe(POOL - 1);
      expect(await db.select().from(user).where(eq(user.email, email))).toEqual(
        [],
      );
      expect(logged.length).toBeGreaterThan(0);
      expect(inspect(logged, { depth: 10 })).not.toContain(email);

      expect((await signUp(email)).status).toBe(200);
      await settle();
      expect(sentTo(email)).toHaveLength(1);
      // The day is full now, for the known address as well.
      expect((await signUp(known)).status).toBe(200);
      await settle();
      expect(sentTo(known)).toEqual([]);
    },
  );

  it.each([
    [400, "a NUL in the name", { name: "a\u0000b" }],
    [400, "a NUL in the picture", { image: "x\u0000" }],
    [403, "a NUL in the link", { callbackURL: "/\u0000" }],
    [400, "half a character in the name", { name: "a\ud800" }],
    [400, "half a character in the picture", { image: "\udfff" }],
    [403, "half a character in the link", { callbackURL: "/\ud800" }],
    [400, "a NUL in the password", { password: `${PASSWORD}\u0000` }],
    [400, "a NUL in an unknown field", { nickname: "\u0000" }],
  ])(
    "answers %i to a sign-up with %s before any lookup",
    async (status, _, extra) => {
      const known = await createAccount();
      await resetCounts();
      const lookups = await Promise.all(
        instances.map(async ({ auth }) =>
          vi.spyOn((await auth.$context).internalAdapter, "findUserByEmail"),
        ),
      );
      const answers = [];
      try {
        for (const email of [newEmail(), known]) {
          const body = { email, password: PASSWORD, name: "Sam", ...extra };
          answers.push(await read(await post("/sign-up/email", body)));
        }
        await settle();
        for (const lookup of lookups) expect(lookup).not.toHaveBeenCalled();
      } finally {
        for (const lookup of lookups) lookup.mockRestore();
      }
      expect(answers[0]).toMatchObject({ status });
      expect(answers[1]).toEqual(answers[0]);
      expect(await getUsed("sign-up")).toBe(0);
    },
  );

  it.each([
    ["an emoji", 200, { name: "Sam 👋" }],
    ["a very long name", 200, { name: "n".repeat(100_000) }],
    ["a very long picture", 200, { image: "n".repeat(100_000) }],
    ["a very long link", 403, { callbackURL: `/${"n".repeat(100_000)}` }],
    ["an unknown language", 200, { locale: "xx-nope", language: 5 }],
    ["dates and an id", 200, { id: "x", createdAt: "no", updatedAt: 5 }],
    ["flags of the wrong type", 200, { banned: "x", isAnonymous: "x" }],
    ["a name that is no text", 400, { name: { a: 1 } }],
    ["a picture that is no text", 400, { image: 5 }],
    ["a link that is no text", 400, { callbackURL: ["/"] }],
    ["a wrong checkbox", 400, { rememberMe: "x" }],
    ["a role", 400, { role: "admin" }],
    ["an end of a ban", 400, { banExpires: "no date" }],
  ])("answers a sign-up with %s the same", async (_, status, extra) => {
    const unknown = await createAccountBody(newEmail(), extra);
    expect(unknown).toMatchObject({ status });
    expect(await createAccountBody(await createAccount(), extra)).toEqual(
      unknown,
    );
  });

  it("answers the same when one address signs up twice at once", async () => {
    const known = await createAccount();
    for (let i = 0; i < 5; i++) {
      for (const email of [newEmail(), known]) {
        await resetCounts();
        const [first, second] = await Promise.all([
          createAccountBody(email),
          createAccountBody(email),
        ]);
        expect(first).toMatchObject({ status: 200 });
        expect(second).toEqual(first);
        expect(await getUsed("sign-up")).toBe(2);
        expect(sentTo(email).length).toBeLessThanOrEqual(2);
      }
    }
  });

  describe("the password of an address nobody has confirmed", () => {
    const signUpWith = (email: string, password: string) =>
      createAccountBody(email, { password });
    const canSignIn = async (email: string, password: string) => {
      const { db, eq, user } = await load();
      await db
        .update(user)
        .set({ emailVerified: true })
        .where(eq(user.email, email));
      const res = await post("/sign-in/email", { email, password });
      return res.status === 200;
    };

    it("stays when one person signs up twice at once", async () => {
      const email = newEmail();
      const [first, second] = await Promise.all([
        signUpWith(email, PASSWORD),
        signUpWith(email, PASSWORD),
      ]);
      await settle();
      expect(second).toEqual(first);
      expect(sentTo(email)).toHaveLength(1);
      expect(await canSignIn(email, PASSWORD)).toBe(true);
    });

    it("goes with a later sign-up, though it stayed at first", async () => {
      const email = newEmail();
      await Promise.all([
        signUpWith(email, PASSWORD),
        signUpWith(email, PASSWORD),
      ]);
      await signUpWith(email, "Str4nger-Pa$$w0rd");
      expect(await canSignIn(email, PASSWORD)).toBe(false);
      expect(await canSignIn(email, "Str4nger-Pa$$w0rd")).toBe(false);
    });

    it("goes when the second one has another, at once or later", async () => {
      for (const isAtOnce of [true, false]) {
        const email = newEmail();
        const first = signUpWith(email, PASSWORD);
        if (!isAtOnce) await first;
        expect(await signUpWith(email, "Str4nger-Pa$$w0rd")).toEqual(
          await first,
        );
        await settle();
        expect(await canSignIn(email, PASSWORD)).toBe(false);
        expect(await canSignIn(email, "Str4nger-Pa$$w0rd")).toBe(false);
      }
    });
  });

  describe("when another sign-up takes the address in between", () => {
    /** The first lookup finds no account yet; `later` are the ones after. */
    const loseRace = async (
      later: (lookup: MockInstance) => void = () => undefined,
    ) => {
      const email = await createAccount();
      await resetCounts();
      const [{ auth }] = instances;
      const { internalAdapter, password } = await auth.$context;
      const lookup = vi.spyOn(internalAdapter, "findUserByEmail");
      const hash = vi.spyOn(password, "hash");
      lookup.mockResolvedValueOnce(null);
      later(lookup);
      try {
        turn = 0;
        const res = await read(
          await post("/sign-up/email", {
            email,
            password: PASSWORD,
            name: "Sam",
          }),
        );
        await settle();
        const hashes = await Promise.all(
          hash.mock.results.map(({ value }) => value as Promise<string>),
        );
        return { email, res, hashes, lookups: lookup.mock.calls.length };
      } finally {
        lookup.mockRestore();
        hash.mockRestore();
      }
    };

    it("answers as usual, with one place, one email and one hash", async () => {
      const { email, res, hashes, lookups } = await loseRace();
      const usual = await post("/sign-up/email", {
        email: newEmail(),
        password: PASSWORD,
        name: "Sam",
      });
      expect(res.status).toBe(200);
      expect(res.headers.map(([name]) => name)).toEqual(
        [...usual.headers].map(([name]) => name),
      );
      expect(lookups).toBe(2);
      expect(sentTo(email).map(({ template }) => template)).toEqual([
        "existing-account",
      ]);
      // Hashing is slow: twice would show in the time.
      expect(hashes).toHaveLength(2);
      expect(new Set(hashes).size).toBe(1);
      await settle();
      expect(await getUsed("sign-up")).toBe(2);
    });

    it.each([
      [
        "the second lookup fails",
        (lookup: MockInstance) =>
          lookup.mockRejectedValueOnce(new Error("database down")),
      ],
      [
        "it happens again",
        (lookup: MockInstance) => lookup.mockResolvedValue(null),
      ],
    ])("tries only once more and says so when %s", async (_, later) => {
      const { res, lookups } = await loseRace(later);
      expect(res.status).toBe(503);
      expect(res.body).toContain("auth:error.emailUnavailable");
      expect(lookups).toBe(2);
      expect(sent).toEqual([]);
      expect(await getUsed("sign-up")).toBe(1);
    });
  });

  it("fails the same for a known and an unknown address", async () => {
    const known = await createAccount();
    const cookie = await signIn(await createAccount());
    await resetCounts();
    const lookups = await Promise.all(
      instances.map(async ({ auth }) =>
        vi
          .spyOn((await auth.$context).internalAdapter, "findUserByEmail")
          .mockRejectedValue(new Error("database down")),
      ),
    );
    const answers = [];
    try {
      for (const email of [known, newEmail()]) {
        for (const [path, body] of [
          ["/sign-up/email", { email, password: PASSWORD, name: "Sam" }],
          ["/change-email", { newEmail: email }],
        ] as const) {
          answers.push(await read(await post(path, body, { cookie })));
        }
      }
    } finally {
      for (const lookup of lookups) lookup.mockRestore();
    }
    await settle();
    expect(answers.map(({ status }) => status)).toEqual([503, 503, 503, 503]);
    expect(answers.slice(2)).toEqual(answers.slice(0, 2));
    expect(sent).toEqual([]);
    expect(await getUsed("sign-up")).toBe(answers.length);
  });

  it("logs a failure after the answer without the address", async () => {
    const email = await createAccount();
    await resetCounts();
    logged.length = 0;
    const lookups = await Promise.all(
      instances.map(async ({ auth }) =>
        vi
          .spyOn((await auth.$context).internalAdapter, "findUserByEmail")
          .mockRejectedValue(
            new Error(`Failed query: select\nparams: ${email},1`, {
              cause: new Error(`Key (email)=(${email}) is locked`),
            }),
          ),
      ),
    );
    try {
      for (const [path, body] of getOpenRoutes(email)) {
        expect((await post(path, body)).status).toBe(200);
      }
      await settle();
    } finally {
      for (const lookup of lookups) lookup.mockRestore();
    }
    expect(logged.length).toBeGreaterThan(0);
    expect(inspect(logged, { depth: 10 })).not.toContain(email);
  });

  it("answers what Better Auth's own routes answer", async () => {
    const [{ auth }] = instances;
    const headers = new Headers({ "x-real-ip": newIp() });
    const email = newEmail();
    const own = [
      await auth.api.signInMagicLink({ body: { email }, headers }),
      await auth.api.requestPasswordReset({ body: { email }, headers }),
      await auth.api.sendVerificationEmail({ body: { email }, headers }),
      ...(hasCodes
        ? [
            await auth.api.sendVerificationOTP({
              body: { email, type: "sign-in" },
              headers,
            }),
          ]
        : []),
    ];
    const ours = [];
    for (const [path, body] of getOpenRoutes(newEmail())) {
      ours.push(await (await post(path, body)).json());
    }
    await settle();
    expect(ours).toEqual(own);
  });

  it.each([
    ["a normal", 0],
    ["a full", POOL],
  ])("shows no difference between addresses on %s day", async (_, used) => {
    const { db, emailLimit, like, verification } = await load();
    const observe = async (email: string) => {
      await resetCounts();
      const seen: unknown[] = [];
      const look = async (path: string, res: Response) => {
        const rows = await db.select().from(emailLimit);
        seen.push({
          path,
          ...(await read(res)),
          counts: rows
            .map(({ key, count }) => `${key.split(":")[0]} ${count}`)
            .sort(),
        });
        await settle();
      };
      for (const [path, body] of getOpenRoutes(email)) {
        await setUsed(used);
        await look(path, await post(path, body));
      }
      const code = { email, otp: "x" };
      for (let i = 0; i < 4; i++) {
        await look("wrong code", await post("/sign-in/email-otp", code));
        const rows = await db
          .select()
          .from(verification)
          .where(like(verification.identifier, `sign-in-otp-${email}`));
        seen.push(rows.map(({ value }) => value.split(":").at(-1)));
      }
      await setUsed(used);
      seen.push(await createAccountBody(email));
      return seen;
    };
    const unknown = await observe(newEmail());
    expect(await observe(await createAccount())).toEqual(unknown);
    expect(
      await observe(await createAccount({ emailVerified: false })),
    ).toEqual(unknown);
  });

  it("keeps each pool working when the other is full", async () => {
    const email = await createAccount();
    const ways = getOpenRoutes(email).filter(
      ([path]) => !path.startsWith("/send-"),
    );
    await resetCounts();
    await setUsed(POOL, ["sign-up"]);
    for (const [path, body] of ways) await post(path, body);
    const refused = newEmail();
    await createAccountBody(refused);
    expect(sentTo(email)).toHaveLength(ways.length);
    expect(sentTo(refused)).toHaveLength(0);

    await resetCounts();
    await setUsed(POOL, ["sign-in"]);
    for (const [path, body] of ways) await post(path, body);
    const welcome = newEmail();
    await createAccountBody(welcome);
    expect(sentTo(email)).toHaveLength(0);
    expect(sentTo(welcome)).toHaveLength(1);
    // Nor does a full day touch passwords.
    await setUsed(POOL);
    await signIn(email);
  });

  it("never passes a limit with 50 requests at the same moment", async () => {
    const fire = async (getInput: () => { email: string; ip: string }) => {
      await resetCounts();
      const results = await Promise.all(
        Array.from({ length: 50 }, () => {
          const { email, ip } = getInput();
          return requestLink(email, { ip });
        }),
      );
      await settle();
      return results.filter(({ status }) => status === 200).length;
    };
    const ip = newIp();
    const answered = await fire(() => ({ email: newEmail(), ip }));
    expect(answered).toBeGreaterThan(0);
    expect(answered).toBeLessThanOrEqual(NETWORK);

    const mailbox = { email: newEmail(), ip: newIp() };
    await fire(() => mailbox);
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.length).toBeLessThanOrEqual(4);

    await fire(() => ({ email: newEmail(), ip: newIp() }));
    // The owner's alert takes a place too.
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.length).toBeLessThanOrEqual(POOL);
    expect(await getUsed("sign-in")).toBeLessThanOrEqual(POOL);
  });

  it("says so when the second email of an address change can't go out", async () => {
    const email = await createAccount();
    const cookie = await signIn(email);
    const next = newEmail();
    await resetCounts();
    const change = await post("/change-email", { newEmail: next }, { cookie });
    expect(change.status).toBe(200);
    await settle();
    const [first] = sentTo(email);
    await setUsed(POOL);
    // Signed in or not: the link may be opened on another device.
    for (const [session, accept] of [
      [cookie, "*/*"],
      ["", "*/*"],
      [cookie, "text/html"],
      ["", "text/html"],
    ]) {
      const refused = await get(getLink(first!), session, accept);
      expect(refused.status).toBe(302);
      expect(refused.headers.get("location")).toBe(
        "http://localhost:3000/auth/error?error=EMAIL_LIMIT_REACHED",
      );
    }
    await settle();
    expect(sentTo(next)).toHaveLength(0);

    // Later the same link works.
    await setUsed(0);
    const accepted = await get(getLink(first!), cookie);
    expect(accepted.headers.get("location") ?? "").not.toContain("error");
    await settle();
    expect(sentTo(next)).toHaveLength(1);
    await get(getLink(sentTo(next)[0]!), cookie);
    const { db, eq, user } = await load();
    expect(
      await db.select().from(user).where(eq(user.email, next)),
    ).toHaveLength(1);
  });

  it("counts the same for a known and an unknown address", async () => {
    const { db, emailLimit } = await load();
    const run = async (email: string) => {
      await resetCounts();
      const ip = newIp();
      const steps = [];
      for (const [path, body] of [
        ["/request-password-reset", { email }],
        ["/send-verification-email", { email }],
        ["/sign-in/magic-link", { email }],
        ...(hasCodes ? [[OTP_ROUTE, { email, type: "sign-in" }] as const] : []),
        ["/request-password-reset", { email }],
        ["/sign-up/email", { email, password: PASSWORD, name: "Sam" }],
      ] as const) {
        const res = await post(path, body, { ip });
        await settle();
        const rows = await db.select().from(emailLimit);
        steps.push({
          path,
          status: res.status,
          counts: rows
            .map(({ key, count }) => `${key.split(":")[0]} ${count}`)
            .sort(),
        });
      }
      return steps;
    };
    const unknown = await run(newEmail());
    expect(unknown[0]!.counts).toEqual([
      "mailbox-network 1",
      "network 1",
      "sign-in 1",
    ]);
    expect(await run(await createAccount())).toEqual(unknown);
    expect(await run(await createAccount({ emailVerified: false }))).toEqual(
      unknown,
    );
  });

  it("says so when no email can go out to change an address", async () => {
    const cookie = await signIn(await createAccount());
    const taken = await createAccount();
    for (const probe of [taken, newEmail()]) {
      await setUsed(POOL);
      sent.length = 0;
      const res = await post("/change-email", { newEmail: probe }, { cookie });
      await settle();
      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({
        code: "auth:error.emailLimitReached",
        message:
          "We reached today's email limit, so nothing was sent. Try again after 00:00 UTC.",
      });
      expect(sent).toHaveLength(0);
    }
    // What strangers asked for before doesn't show through this answer.
    for (const probe of [taken, newEmail()]) {
      await setUsed(POOL - 1);
      await post("/send-verification-email", { email: probe });
      const res = await post(
        "/change-email",
        { newEmail: newEmail() },
        { cookie },
      );
      expect(res.status).toBe(503);
    }
  });

  it("keeps sign-ups apart from other requests on a shared network", async () => {
    const email = await createAccount();
    await resetCounts();
    const ip = newIp();
    const signUps: number[] = [];
    for (let i = 0; i <= NETWORK; i++) {
      await setUsed(0);
      const body = { email: newEmail(), password: PASSWORD, name: "Sam" };
      signUps.push((await post("/sign-up/email", body, { ip })).status);
    }
    expect(signUps.slice(NETWORK - 1)).toEqual([200, 429]);
    await settle();
    expect((await requestLink(email, { ip })).status).toBe(200);
    await settle();
    expect(sentTo(email)).toHaveLength(1);
  });

  it("limits one network over all routes, however long it asks", async () => {
    const attack = async (ip: string) => {
      const statuses: number[] = [];
      for (let i = 0; i < 60; i++) {
        const email = newEmail();
        const routes = [
          ...getOpenRoutes(email),
          ["/sign-up/email", { email, password: PASSWORD, name: "Sam" }],
        ] as const;
        const [path, body] = routes[i % routes.length]!;
        statuses.push((await post(path, body, { ip })).status);
      }
      await settle();
      return new Set(statuses);
    };
    const ip = newIp();
    // Nothing is reset: only the hours pass.
    for (let hour = 0; hour < 3; hour++) {
      await attack(ip);
      await passHour();
    }
    expect(await attack(ip)).toEqual(new Set([429]));
    expect(await getUsed("sign-in")).toBe(NETWORK);
    expect(await getUsed("sign-up")).toBe(NETWORK);

    // An IPv6 customer often has a whole /56: it counts as one.
    for (let i = 0; i < 2; i++) await attack(`2001:db8:1:1${i}f::1`);
    expect(await getUsed("sign-in")).toBe(2 * NETWORK);
    expect(await getUsed("sign-up")).toBe(2 * NETWORK);

    // The neighbor still gets theirs.
    const email = newEmail();
    const neighbor = { ip: "2001:db8:1:200::1" };
    expect((await requestLink(email, neighbor)).status).toBe(200);
    await settle();
    expect(sentTo(email)).toHaveLength(1);
  });

  it("counts only requests the server would accept", async () => {
    const email = await createAccount();
    await resetCounts();
    const { db, emailLimit } = await load();
    const refused: [string, Record<string, unknown>][] = [
      ["/organization/invite-member", { email, role: "member" }],
      ["/email-otp/send-verification-otp", { email, type: "change-email" }],
      ["/email-otp/send-verification-otp", { email, type: "nonsense" }],
      ["/sign-in/magic-link", { email: ` ${email} ` }],
      ["/sign-in/magic-link", { email: "not an email" }],
      ["/sign-up/email", { email, password: "x", name: "Sam" }],
      ["/change-email", { newEmail: email }],
      ["/delete-user", {}],
    ];
    for (const [path, body] of refused) {
      expect((await post(path, body)).status).toBeGreaterThanOrEqual(400);
    }
    expect((await get("/verify-email?token=x")).status).toBe(401);
    await settle();
    expect(await db.select().from(emailLimit)).toEqual([]);
  });

  it("keeps a code that was sent working once no more are sent", async ({
    skip,
  }) => {
    skip(!hasCodes);
    const email = await createAccount();
    await resetCounts();
    const ip = newIp();
    const real = await read(await requestCode(email, { ip }));
    await settle();
    const code = sentTo(email)[0]!.variables.otp;

    let last = real;
    for (let i = 0; i < 8; i++) {
      last = await read(await requestCode(email, { ip }));
      await settle();
    }
    await settle();
    expect(sentTo(email)).toHaveLength(4);
    expect(last).toEqual(real);
    // Nor does a full day end it.
    await setUsed(POOL);
    expect(await read(await requestCode(email))).toEqual(real);

    const res = await post("/sign-in/email-otp", { email, otp: code });
    expect(res.status).toBe(200);
  });

  it.for([
    ["the network asked enough", 0],
    ["the day is used up", POOL],
  ] as const)(
    "makes no new code to guess once %s",
    async ([, total], { skip }) => {
      skip(!hasCodes);
      const email = await createAccount();
      await resetCounts();
      const ip = newIp();
      for (let i = 0; i < 4; i++) await requestCode(email, { ip });
      await settle();
      await setUsed(total);
      const asker = total ? newIp() : ip;
      // The last guess spends the code; a new one would still be here.
      for (let i = 0; i < 3; i++) {
        await post("/sign-in/email-otp", { email, otp: "x" });
      }
      await requestCode(email, { ip: asker });
      await settle();
      await post("/sign-in/email-otp", { email, otp: "x" });
      await requestCode(email, { ip: asker });
      await settle();
      const { db, eq, verification } = await load();
      expect(
        await db
          .select()
          .from(verification)
          .where(eq(verification.identifier, `sign-in-otp-${email}`)),
      ).toEqual([]);
    },
  );

  it("never passes either pool's total, at the same moment", async () => {
    const pools = ["sign-up", "sign-in"] as const;
    const results = await Promise.all(
      Array.from({ length: 100 }, async (_, i) => {
        const pool = pools[i % 2]!;
        const isAdmitted =
          await instances[i % 4 < 2 ? 0 : 1].budget.claimDailyEmail(pool);
        return isAdmitted ? 1 : 0;
      }),
    );
    await settle();
    // The alerts take places too, unless the others were faster.
    const admitted = results.filter(Boolean).length;
    expect(admitted + sentTo("owner@example.test").length).toBe(2 * POOL);
    expect(await getUsed("sign-up")).toBe(POOL);
    expect(await getUsed("sign-in")).toBe(POOL);
  });

  it("answers everyone alike around the end of the day, but not a password", async () => {
    const email = await createAccount();
    const unconfirmed = await createAccount({ emailVerified: false });
    for (const count of [POOL - 1, POOL]) {
      for (const path of [
        "/sign-in/magic-link",
        "/request-password-reset",
        "/send-verification-email",
      ]) {
        for (const probe of [email, unconfirmed, newEmail()]) {
          await setUsed(count);
          const first = await post(path, { email: probe });
          await settle();
          const second = await post(path, { email: newEmail() });
          await settle();
          expect([first.status, second.status]).toEqual([200, 200]);
        }
      }
    }
    await setUsed(POOL);
    sent.length = 0;
    await requestLink(email);
    await settle();
    expect(sent).toHaveLength(0);
    await signIn(email);
  });

  it.each(["Sam", " Sam ", ""])(
    "answers a sign-up as %j the same for a taken address",
    async (name) => {
      const answers = [];
      for (const email of [
        newEmail(),
        await createAccount(),
        await createAccount({ emailVerified: false }),
      ]) {
        answers.push(await createAccountBody(email, { name }));
      }
      expect(answers[0]).toMatchObject({ status: 200 });
      expect(answers[1]).toEqual(answers[0]);
      expect(answers[2]).toEqual(answers[0]);
    },
  );

  it("gives the public forms a small share of their own", async () => {
    const results = [];
    for (let i = 0; i < 8; i++) {
      results.push(await instances[i % 2]!.budget.claimFormEmail());
    }
    // A tenth of the day's 60.
    expect(results).toEqual([...Array(6).fill(true), false, false]);
    expect(await getUsed("sign-up")).toBe(6);
    expect(await getUsed("sign-in")).toBe(0);
    await setUsed(POOL, ["sign-up"]);
    const { db, emailLimit, eq } = await load();
    await db.delete(emailLimit).where(eq(emailLimit.key, "forms"));
    expect(await instances[0].budget.claimFormEmail()).toBe(false);
  });

  it.each([
    ["en", "Too many requests right now. Please wait a while, then try again."],
    [
      "es",
      "Hay demasiadas solicitudes ahora mismo. Espera un rato e inténtalo de nuevo.",
    ],
    ["ar", "الطلبات كثيرة الآن. انتظر قليلًا ثم حاول مرة أخرى."],
  ])("explains the limit in %s", async (locale, message) => {
    const ip = newIp();
    for (let i = 0; i < NETWORK; i++) await requestLink(newEmail(), { ip });
    const res = await requestLink(newEmail(), { ip, locale });
    expect(await res.json()).toMatchObject({
      code: "auth:error.tooManyRequests",
      message,
    });
  });

  it("counts confirmation links asked for by signing in, silently", async () => {
    const email = await createAccount({ emailVerified: false });
    const ip = newIp();
    for (let i = 0; i < 4; i++) {
      await post("/send-verification-email", { email }, { ip });
    }
    await settle();
    sent.length = 0;
    const res = await post(
      "/sign-in/email",
      { email, password: PASSWORD },
      { ip },
    );
    await settle();
    expect(res.status).toBe(401);
    expect(sentTo(email)).toHaveLength(0);
  });

  it("counts the new mailbox when a guest changes their email", async () => {
    // Guests aren't confirmed, so the link goes straight to the new address.
    const email = await createAccount();
    const cookie = await signIn(email);
    const { db, eq, user } = await load();
    await db
      .update(user)
      .set({ emailVerified: false })
      .where(eq(user.email, email));
    const guest = cookie
      .split("; ")
      .filter((part) => !part.includes("session_data"))
      .join("; ");
    const newMailbox = newEmail();
    const [name, domain] = newMailbox.split("@");
    const ip = newIp();
    for (let i = 0; i < 3; i++) {
      await requestLink(newMailbox, { ip });
    }
    await settle();
    sent.length = 0;
    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) {
      const res = await post(
        "/change-email",
        { newEmail: `${name}+${i}@${domain}` },
        { cookie: guest, ip },
      );
      statuses.push(res.status);
    }
    // Their own address: it says so when nothing is sent.
    expect(statuses).toEqual([200, 429, 429]);
    await settle();
    expect(sent).toHaveLength(1);
  });

  it("alerts the owner once at 70%, with counts only", async () => {
    await setUsed(POOL * 0.7 - 1);
    const emails = [newEmail(), newEmail()];
    await Promise.all(emails.map((email) => requestLink(email)));
    await settle();
    const alerts = sentTo("owner@example.test");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.variables.message).toContain(
      "21 of today's 30 sign-in emails",
    );
    expect(JSON.stringify(alerts)).not.toContain(`limit-${RUN}`);
    // The alert counts too: whatever went out is in the total.
    expect(await getUsed("sign-in")).toBe(POOL * 0.7 - 1 + sent.length);
  });

  it("sends the alert with a later email when it failed", async () => {
    failing.templates.add("contact-form");
    await setUsed(POOL * 0.7 - 1);
    const [first] = instances;
    expect(await first.budget.claimDailyEmail("sign-in")).toBe(true);
    await settle();
    // The place it took is free again.
    expect(await getUsed("sign-in")).toBe(POOL * 0.7);
    failing.templates.clear();
    expect(await first.budget.claimDailyEmail("sign-in")).toBe(true);
    await settle();
    expect(sentTo("owner@example.test")).toHaveLength(1);
  });

  it("stores no mailbox or address, and drops rows once they expire", async () => {
    const { db, emailLimit, sql } = await load();
    const ip = newIp();
    await requestLink(newEmail(), { ip });
    await settle();
    const rows = await db.select().from(emailLimit);
    expect(rows.length).toBe(3);
    expect(JSON.stringify(rows)).not.toMatch(new RegExp(`example|${ip}`));

    await db.update(emailLimit).set({ expiresAt: sql`now() - interval '1 s'` });
    await requestLink(newEmail());
    await settle();
    const left = await db.select().from(emailLimit);
    const keys = new Set(left.map(({ key }) => key));
    // The day's counter is the one row used again, from 1.
    expect(rows.map(({ key }) => key).filter((key) => keys.has(key))).toEqual([
      "sign-in",
    ]);
    expect(await getUsed("sign-in")).toBe(1);
  });

  it("lets only admins create an organization", async () => {
    const create = async (role: string) =>
      post(
        "/organization/create",
        { name: "Buy now at evil.example", slug: `limit-${RUN}-${role}` },
        { cookie: await signIn(await createAccount({ role })) },
      );
    expect((await create("user")).status).toBe(403);
    expect((await create("admin")).status).toBe(200);
  });

  it("limits invitations and the signed-in user's own emails", async () => {
    const cookie = await signIn(await createAccount({ role: "admin" }));
    const organization = (await (
      await post(
        "/organization/create",
        { name: "Team", slug: `limit-${RUN}-team` },
        { cookie },
      )
    ).json()) as { id: string };
    const ip = newIp();
    const invited = newEmail();
    const invites: number[] = [];
    const deletions: number[] = [];
    for (let i = 0; i < 5; i++) {
      await setUsed(0);
      invites.push(
        (
          await post(
            "/organization/invite-member",
            {
              email: invited,
              role: "member",
              organizationId: organization.id,
              resend: true,
            },
            { cookie, ip },
          )
        ).status,
      );
      deletions.push((await post("/delete-user", {}, { cookie, ip })).status);
    }
    await settle();
    expect(invites).toEqual([200, 200, 200, 200, 200]);
    expect(deletions).toEqual([200, 200, 200, 200, 200]);
    expect(sentTo(invited)).toHaveLength(4);
  });

  describe("invitations", () => {
    const DAILY = 20;
    const SHARE = POOL / 2;

    const createOrganization = async (cookie: string) => {
      const res = await post(
        "/organization/create",
        { name: "Team", slug: `limit-${RUN}-invites-${nextId++}` },
        { cookie },
      );
      return ((await res.json()) as { id: string }).id;
    };
    const invite = (cookie: string, organizationId: string, extra = {}) =>
      post(
        "/organization/invite-member",
        { email: newEmail(), role: "member", organizationId, ...extra },
        { cookie },
      );
    /** Leaves only the limit of one person. */
    const freePools = async () => {
      const { db, emailLimit, inArray } = await load();
      await db
        .delete(emailLimit)
        .where(inArray(emailLimit.key, ["sign-up", "invitations"]));
    };

    it("lets one person send 20 a day, over all organizations", async () => {
      const cookie = await signIn(await createAccount({ role: "admin" }));
      let organizationId = await createOrganization(cookie);
      const first = organizationId;
      const again = { email: newEmail(), resend: true };
      await resetCounts();

      expect((await invite(cookie, first, again)).status).toBe(200);
      // Sending it again counts too.
      expect((await invite(cookie, first, again)).status).toBe(200);
      for (let i = 2; i < DAILY - 2; i++) {
        if (i % 6 === 0) {
          await post("/organization/delete", { organizationId }, { cookie });
          organizationId = await createOrganization(cookie);
        }
        await freePools();
        expect((await invite(cookie, organizationId)).status).toBe(200);
      }

      await freePools();
      const other = await createOrganization(cookie);
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          invite(cookie, i % 2 ? other : organizationId),
        ),
      );
      expect(results.filter(({ status }) => status === 200)).toHaveLength(2);
      expect(results.filter(({ status }) => status === 429)).toHaveLength(6);
      await settle();
      expect(sent).toHaveLength(DAILY);

      // The refused ones took nothing from everybody's emails.
      expect(await getUsed("sign-up")).toBe(2);
      const resend = { ...again, organizationId: other };
      expect((await invite(cookie, other, resend)).status).toBe(429);

      const someone = await signIn(await createAccount({ role: "admin" }));
      const theirs = await createOrganization(someone);
      expect((await invite(someone, theirs)).status).toBe(200);
    });

    it.each([
      [
        "en",
        "You reached today's limit of invitations, so nothing was sent. Try again after 00:00 UTC.",
      ],
      [
        "es",
        "Llegaste al límite de invitaciones de hoy y no se envió nada. Inténtalo de nuevo después de las 00:00 UTC.",
      ],
      [
        "ar",
        "وصلت إلى حد الدعوات لهذا اليوم، ولم يُرسل أي شيء. حاول مرة أخرى بعد الساعة 00:00 بتوقيت UTC.",
      ],
    ])("says so in %s", async (locale, message) => {
      const cookie = await signIn(await createAccount({ role: "admin" }));
      const organizationId = await createOrganization(cookie);
      await resetCounts();
      const { db, emailLimit, like } = await load();
      await invite(cookie, organizationId);
      await db
        .update(emailLimit)
        .set({ count: DAILY })
        .where(like(emailLimit.key, "inviter:%"));
      const res = await post(
        "/organization/invite-member",
        { email: newEmail(), role: "member", organizationId },
        { cookie, locale },
      );
      expect(res.status).toBe(429);
      expect(await res.json()).toMatchObject({
        code: "auth:error.invitationLimitReached",
        message,
      });
    });

    it("leave half of their pool to new accounts, and say so", async () => {
      const owners: [cookie: string, organizationId: string][] = [];
      for (let i = 0; i < 2; i++) {
        const cookie = await signIn(await createAccount({ role: "admin" }));
        owners.push([cookie, await createOrganization(cookie)]);
      }
      await resetCounts();
      const results = await Promise.all(
        Array.from({ length: SHARE + 5 }, (_, i) => invite(...owners[i % 2]!)),
      );
      const refused = results.filter(({ status }) => status === 503);
      expect(refused).toHaveLength(5);
      expect(await refused[0]!.json()).toMatchObject({
        code: "auth:error.emailLimitReached",
      });
      await settle();
      expect(sent).toHaveLength(SHARE);
      expect(await getUsed("sign-up")).toBe(SHARE);
      expect(await getUsed("sign-in")).toBe(0);

      sent.length = 0;
      const email = newEmail();
      await post("/sign-up/email", { email, password: PASSWORD, name: "Sam" });
      await settle();
      expect(sentTo(email)).toHaveLength(1);
    });
  });

  /** An organization whose owner isn't an admin (anymore). */
  const createOwned = async () => {
    const { db, eq, member, organization, user } = await load();
    const email = await createAccount({ role: "admin" });
    const cookie = await signIn(email);
    const slug = `limit-${RUN}-owned-${nextId++}`;
    const res = await post(
      "/organization/create",
      { name: "Team", slug },
      { cookie },
    );
    const { id } = (await res.json()) as { id: string };
    await db.update(user).set({ role: "user" }).where(eq(user.email, email));
    const memberEmail = await createAccount();
    const [other] = await db
      .select()
      .from(user)
      .where(eq(user.email, memberEmail));
    const memberId = `limit-${RUN}-${nextId++}`;
    await db.insert(member).values({
      id: memberId,
      organizationId: id,
      userId: other!.id,
      role: "member",
      createdAt: new Date(),
    });
    const find = () =>
      db.select().from(organization).where(eq(organization.id, id));
    return { ownerEmail: email, cookie, id, slug, memberEmail, memberId, find };
  };

  it("lets owners who aren't admins do all but invite and rename", async () => {
    // Their session still says admin: the role is read fresh.
    const { ownerEmail, cookie, id, slug, memberEmail, memberId, find } =
      await createOwned();
    sent.length = 0;
    const refused: [string, Record<string, unknown>][] = [
      ["invite-member", { email: newEmail(), role: "member" }],
      ["update", { data: { name: "Buy now at evil.example" } }],
      ["update", { data: { logo: "", slug: "evil" } }],
    ];
    const allowed: [string, Record<string, unknown>][] = [
      ["update", { data: { logo: "" } }],
      ["cancel-invitation", { invitationId: `${memberId}-invitation` }],
      ["update-member-role", { memberId, role: "admin" }],
      ["remove-member", { memberIdOrEmail: memberId }],
    ];
    const { db, eq, invitation, member, user } = await load();
    const [owner] = await db
      .select()
      .from(user)
      .where(eq(user.email, ownerEmail));
    const [other] = await db
      .select()
      .from(member)
      .where(eq(member.id, memberId));
    await db.insert(invitation).values({
      id: `${memberId}-invitation`,
      organizationId: id,
      email: newEmail(),
      role: "member",
      status: "pending",
      inviterId: owner!.id,
      expiresAt: new Date(Date.now() + 60_000),
    });
    for (const [status, changes] of [
      [403, refused],
      [200, allowed],
    ] as const) {
      for (const [path, body] of changes) {
        const res = await post(
          `/organization/${path}`,
          { organizationId: id, ...body },
          { cookie },
        );
        expect([path, res.status]).toEqual([path, status]);
      }
    }
    await settle();
    expect(sent).toHaveLength(0);
    const [kept] = await find();
    expect([kept?.name, kept?.slug]).toEqual(["Team", slug]);
    await db.insert(member).values(other!);

    const left = await post(
      "/organization/leave",
      { organizationId: id },
      { cookie: await signIn(memberEmail) },
    );
    expect(left.status).toBe(200);
    const deleted = await post(
      "/organization/delete",
      { organizationId: id },
      { cookie },
    );
    expect(deleted.status).toBe(200);
    expect(await find()).toEqual([]);
  });

  it("signs in with an emailed link or code, and remembers which", async () => {
    const email = await createAccount();
    sent.length = 0;
    await requestLink(email);
    await settle();
    const { search } = new URL(sentTo(email)[0]!.variables.url!);
    const byLink = await get(`/magic-link/verify${search}`);
    expect(byLink.headers.getSetCookie().join()).toContain("=magicLink");
    if (!hasCodes) return;

    await requestCode(email);
    await settle();
    const byCode = await post("/sign-in/email-otp", {
      email,
      otp: sentTo(email)[1]!.variables.otp,
    });
    expect(byCode.headers.getSetCookie().join()).toContain("=emailOtp");
  });

  it("sends no code for anything but signing in", async () => {
    const email = await createAccount();
    sent.length = 0;
    for (const type of ["email-verification", "forget-password"]) {
      const res = await post("/email-otp/send-verification-otp", {
        email,
        type,
      });
      expect(res.status).toBe(hasCodes ? 400 : 404);
    }
    await settle();
    expect(sent).toHaveLength(0);
  });

  it("refuses emails clearly, not passwords, while the counts are locked", async () => {
    const email = await createAccount();
    const { db, sql } = await load();
    const released = createSignal();
    const locked = createSignal();
    const holder = db.transaction(async (tx) => {
      await tx.execute(sql`lock table email_limit in access exclusive mode`);
      locked.resolve();
      await released.promise;
    });
    await locked.promise;

    const requests = Array.from({ length: 40 }, () => requestLink(newEmail()));
    const startedAt = performance.now();
    const signIns = Promise.all([signIn(email), signIn(email)]);
    const inTime = await Promise.race([
      signIns.then(() => true),
      new Promise((resolve) => setTimeout(() => resolve(false), 5000)),
    ]);
    const tookMs = performance.now() - startedAt;
    const isAnswered = await Promise.race([
      Promise.all(requests).then(() => true),
      new Promise((resolve) => setTimeout(() => resolve(false), 5000)),
    ]);
    released.resolve();
    await holder;
    expect(inTime).toBe(true);
    expect(tookMs).toBeLessThan(3000);
    expect(isAnswered).toBe(true);
    const [refused] = await Promise.all(requests);
    expect(refused!.status).toBe(503);
    expect(await refused!.json()).toMatchObject({
      code: "auth:error.emailUnavailable",
      message: "We can't send emails right now. Please try again in a minute.",
    });
    await settle();

    // Back to normal on its own.
    await vi.waitFor(
      async () => {
        for (let i = 0; i < 2; i++) {
          expect((await requestLink(newEmail())).status).toBe(200);
        }
      },
      { timeout: 10_000, interval: 500 },
    );
    await settle();
  });
});
