import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HttpException } from "@workspace/shared/utils";

const mocks = vi.hoisted(() => ({
  captureException:
    vi.fn<(error: unknown, extra?: Record<string, unknown>) => void>(),
  handleAuth: vi.fn<() => Promise<{ response: Response; error?: unknown }>>(),
}));

vi.mock("@workspace/monitoring-web/server", () => ({
  captureException: mocks.captureException,
}));
vi.mock("@workspace/i18n/server", () => ({
  getTranslation: () => Promise.resolve({ t: (key: string) => key, i18n: {} }),
}));
vi.mock("@workspace/i18n", () => ({ isKey: () => true }));
vi.mock("@workspace/auth/server", () => ({ handleAuth: mocks.handleAuth }));
vi.mock("@workspace/auth", () => ({ ERROR_MESSAGES: {} }));

const { onError } = await import("../on-error");
const { authRouter } = await import("../../modules/auth/router");

const aiError = Object.assign(new Error("Incorrect API key"), {
  name: "AI_APICallError",
  statusCode: 401,
});
const stripeError = Object.assign(new Error("Invalid API Key"), {
  name: "StripeAuthenticationError",
  statusCode: 401,
});
const apiError = Object.assign(new Error("Unauthorized"), {
  name: "APIError",
  statusCode: 401,
});

/** Fails the request the way a real handler would. */
const request = async (path: string, error?: unknown) => {
  const app = new Hono<{ Variables: { locale: string } }>()
    .basePath("/api")
    .use(async (_, next) => next())
    .route("/auth", authRouter)
    .post("/yovlo/draft", () => {
      throw error;
    })
    .post("/billing/webhook/stripe", () => {
      throw error;
    })
    .get("/users/:id", () => {
      throw error;
    })
    .onError(onError);
  const method =
    path.startsWith("/api/yovlo") || path.startsWith("/api/billing")
      ? "POST"
      : "GET";

  return app.request(path, { method });
};

const reported = () =>
  mocks.captureException.mock.calls.map(([, extra]) => extra?.route);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockReturnValue();
});

describe("failures that alert the owner", () => {
  it.each([
    ["an unexpected error", "/api/users/42", new Error("x"), "/api/users/:id"],
    ["a refused AI key (401)", "/api/yovlo/draft", aiError, "/api/yovlo/draft"],
    [
      "a missing limits table (503)",
      "/api/yovlo/draft",
      new HttpException(503, { code: "error.general" }),
      "/api/yovlo/draft",
    ],
    [
      "a payment for an unknown customer (404)",
      "/api/billing/webhook/stripe",
      new HttpException(404, { code: "billing:error.customerNotFound" }),
      "/api/billing/webhook/stripe",
    ],
    [
      "a wrong webhook secret (400)",
      "/api/billing/webhook/stripe",
      new HttpException(400, {
        code: "billing:error.webhook.signatureInvalid",
        cause: new Error("our own event"),
      }),
      "/api/billing/webhook/stripe",
    ],
    [
      "a refused Stripe key (401)",
      "/api/billing/webhook/stripe",
      stripeError,
      "/api/billing/webhook/stripe",
    ],
  ])("reports %s once", async (_name, path, error, route) => {
    await request(path, error);

    expect(reported()).toStrictEqual([route]);
  });

  it.each([
    [
      "no plan (403)",
      "/api/yovlo/draft",
      new HttpException(403, { code: "error.forbidden" }),
    ],
    [
      "no emails left today (503)",
      "/api/users/42",
      new HttpException(503, { code: "auth:error.emailLimitReached" }),
    ],
    ["too many drafts (429)", "/api/yovlo/draft", new HttpException(429)],
    ["a malformed body (400)", "/api/yovlo/draft", new HTTPException(400)],
    ["no permission (401)", "/api/users/42", apiError],
    [
      "an unsigned webhook (400)",
      "/api/billing/webhook/stripe",
      new HttpException(400, {
        code: "billing:error.webhook.signatureNotFound",
      }),
    ],
    [
      "a signature that is not from Stripe (400)",
      "/api/billing/webhook/stripe",
      new HttpException(400, {
        code: "billing:error.webhook.signatureInvalid",
      }),
    ],
    [
      "an event we don't use (400)",
      "/api/billing/webhook/stripe",
      new HttpException(400, { code: "billing:error.webhook.invalidEvent" }),
    ],
  ])("stays quiet for %s", async (_name, path, error) => {
    await request(path, error);

    expect(reported()).toStrictEqual([]);
  });
});

describe("sign-in", () => {
  const answer = (response: Response, error?: unknown) =>
    mocks.handleAuth.mockResolvedValue({ response, error });

  it("reports a server error with its cause and answers 500", async () => {
    const cause = new Error("database down");
    answer(new Response(null, { status: 500 }), cause);

    const response = await request("/api/auth/sign-in/email");

    expect(response.status).toBe(500);
    expect(reported()).toStrictEqual(["/api/auth/*"]);
    expect(mocks.captureException.mock.calls[0]?.[0]).toMatchObject({ cause });
  });

  it("reports a session that could not be created (401)", async () => {
    answer(
      Response.json({ code: "FAILED_TO_CREATE_SESSION" }, { status: 401 }),
    );

    expect((await request("/api/auth/sign-in/email")).status).toBe(401);
    expect(reported()).toStrictEqual(["/api/auth/*"]);
  });

  it.each([
    [
      "a wrong password",
      "/api/auth/sign-in/email",
      () =>
        Response.json({ code: "INVALID_EMAIL_OR_PASSWORD" }, { status: 401 }),
    ],
    [
      "a cancelled Google sign-in",
      "/api/auth/callback/google",
      () =>
        new Response(null, {
          status: 302,
          headers: { location: "/auth/error?error=access_denied" },
        }),
    ],
    [
      "a redirect whose address claims an error",
      "/api/auth/callback/google?error=unable_to_x",
      () =>
        new Response(null, {
          status: 302,
          headers: { location: "/?error=invalid_code" },
        }),
    ],
    [
      "a finished sign-in",
      "/api/auth/callback/google",
      () => new Response(null, { status: 302, headers: { location: "/" } }),
    ],
  ])("stays quiet for %s", async (_name, path, response) => {
    answer(response());
    await request(path);

    expect(reported()).toStrictEqual([]);
  });
});
