import { Hono } from "hono";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { onError } from "../../../utils/on-error";

vi.hoisted(() => {
  Object.assign(process.env, {
    SKIP_ENV_VALIDATION: "1",
    DATABASE_URL: "postgres://127.0.0.1:1/none",
    NEXT_PUBLIC_URL: "https://www.yovlo.test",
    BETTER_AUTH_SECRET: crypto.randomUUID(),
  });
});
const down = vi.hoisted(
  () => () =>
    Promise.reject(
      Object.assign(new Error("connect ECONNREFUSED"), {
        code: "ECONNREFUSED",
      }),
    ),
);
const fail = vi.hoisted(() => (reject: () => Promise<never>) => () => {
  const query = reject();
  query.catch(() => undefined);
  return Object.assign(query, { values: reject });
});
// Each query fails at once; the real client waits longer after each failure.
vi.mock("drizzle-orm/postgres-js", async (importActual) => {
  const actual = await importActual<typeof import("drizzle-orm/postgres-js")>();
  return {
    ...actual,
    drizzle: (config: { client: object }) => {
      Object.assign(config.client, { unsafe: fail(down), begin: fail(down) });
      return Reflect.apply(actual.drizzle, undefined, [config]);
    },
  };
});
vi.mock("@workspace/email/server", () => ({ sendEmail: vi.fn<() => void>() }));

const TOKEN = "s3cretToken0123456789abc";
const EMAIL = "sam.smith@example.test";
const SECRETS = /s3cret|sam\.smith|example\.test/i;

describe("sign-in while the database is down", () => {
  const app = new Hono<{ Variables: { locale: string } }>()
    .basePath("/api")
    .onError(onError);

  beforeAll(async () => {
    const { authRouter } = await import("../router");
    app.route("/auth", authRouter);
  }, 60_000);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each<[path: string, status: number, body?: Record<string, string>]>([
    [`/reset-password/${TOKEN}?callbackURL=/auth/password/update`, 500],
    ["/reset-password", 500, { token: TOKEN, newPassword: "N3w-Pa$$w0rd!" }],
    // These count the email first, and say that none can be sent.
    ["/request-password-reset", 503, { email: EMAIL }],
    [`/magic-link/verify?token=${TOKEN}`, 500],
    ["/sign-in/magic-link", 503, { email: EMAIL }],
    ["/sign-in/email", 500, { email: EMAIL, password: "N3w-Pa$$w0rd!" }],
    [
      "/sign-up/email",
      503,
      { email: EMAIL, password: "N3w-Pa$$w0rd!", name: "Sam" },
    ],
  ])(
    "answers %s with a clean %i and a clean log",
    async (path, status, body) => {
      const lines: unknown[] = [];
      for (const level of ["log", "info", "warn", "error", "debug"] as const) {
        vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
          lines.push(...args);
        });
      }

      const response = await app.request(
        `https://www.yovlo.test/api/auth${path}`,
        {
          method: body ? "POST" : "GET",
          headers: {
            "content-type": "application/json",
            origin: "https://www.yovlo.test",
          },
          ...(body && { body: JSON.stringify(body) }),
        },
      );
      const answer = await response.text();
      vi.restoreAllMocks();

      const log = lines
        .map((line) =>
          line instanceof Error
            ? `${line.stack} ${String(line.cause)}`
            : typeof line === "string"
              ? line
              : JSON.stringify(line),
        )
        .join("\n");

      expect(response.status).toBe(status);
      expect(JSON.parse(answer)).toMatchObject({ status });
      expect(answer).not.toMatch(/Failed query|ECONN/);
      expect(answer.replace(TOKEN, "")).not.toMatch(SECRETS);
      expect(log).toContain(
        status === 503 ? "Failed to count an email request" : "Failed query",
      );
      expect(log).toContain("ECONNREFUSED");
      expect(log).toMatch(/\n\s+at .+:\d+:\d+/);
      expect(log).not.toMatch(SECRETS);
      expect(log).not.toContain("SERVER_ERROR");
    },
  );

  it("logs a 500 that Better Auth answers itself", async () => {
    const { auth } = await import("@workspace/auth/server");
    const { logger } = await import("@workspace/shared/logger");
    vi.spyOn(console, "error").mockReturnValue();
    const log = vi.spyOn(logger, "error");
    vi.spyOn(auth, "handler").mockResolvedValue(
      Response.json({ message: "Failed to save session" }, { status: 500 }),
    );

    const response = await app.request("/api/auth/sign-in/email", {
      method: "POST",
    });

    expect(response.status).toBe(500);
    expect(log).toHaveBeenCalledWith(
      "Sign-in request failed",
      expect.stringContaining("Failed to save session"),
    );
  });
});
