import { zValidator } from "@hono/zod-validator";
import { APICallError, LoadAPIKeyError, RetryError } from "ai";
import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  captureException:
    vi.fn<(error: unknown, extra?: Record<string, unknown>) => void>(),
  generateText: vi.fn<() => Promise<{ text: string }>>(),
  admit: vi.fn<() => Promise<boolean>>(),
}));

vi.mock("@workspace/monitoring-web/server", () => ({
  captureException: mocks.captureException,
}));
vi.mock("@workspace/i18n/server", () => ({
  getTranslation: () => Promise.resolve({ t: (key: string) => key, i18n: {} }),
}));
vi.mock("@workspace/i18n", () => ({ isKey: () => true }));
vi.mock("../queries", () => ({ admitDraft: mocks.admit }));
vi.mock("../../../env", () => ({ env: {} }));
vi.mock("../../../middleware", () => ({
  enforceAuth: async (
    c: { set: (key: string, value: unknown) => void },
    next: () => Promise<void>,
  ) => {
    c.set("user", { id: "u1" });
    await next();
  },
  validate: zValidator,
}));
vi.mock("@workspace/billing/server", () => ({
  getCustomersWithPurchasesByReferenceId: () => Promise.resolve([]),
}));
vi.mock("@workspace/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/billing")>()),
  getActivePlan: () => "premium",
}));
vi.mock("@ai-sdk/openai", () => ({ openai: { responses: () => "model" } }));
// The real error classes, a fake call: no paid provider is ever reached.
vi.mock("ai", async (importOriginal) => ({
  ...(await importOriginal<typeof import("ai")>()),
  generateText: mocks.generateText,
}));

const { yovloRouter } = await import("../router");
const { onError } = await import("../../../utils/on-error");

const app = new Hono<{ Variables: { locale: string } }>()
  .basePath("/api")
  .route("/yovlo", yovloRouter)
  .onError(onError);

const draft = () =>
  app.request("/api/yovlo/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: "s", prompt: "p" }),
  });

const refused = (statusCode: number) =>
  new APICallError({
    message: "Incorrect API key provided: sk-secret",
    url: "https://api.openai.com/v1/responses",
    requestBodyValues: {},
    statusCode,
  });

const limited = refused(429);

describe("our AI provider fails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.admit.mockResolvedValue(true);
    vi.spyOn(console, "error").mockReturnValue();
  });

  it.each([
    ["refuses our key (401)", refused(401)],
    ["forbids our key (403)", refused(403)],
    ["is out of credit (402)", refused(402)],
    ["limits us (429)", limited],
    [
      "still limits us after retries",
      new RetryError({
        message: "Failed after 3 attempts",
        reason: "maxRetriesExceeded",
        errors: [limited],
      }),
    ],
    ["is down (500)", refused(500)],
    ["has no key", new LoadAPIKeyError({ message: "API key is missing" })],
    ["is unreachable", new TypeError("fetch failed")],
  ])("answers 503 and alerts when it %s", async (_name, error) => {
    mocks.generateText.mockRejectedValue(error);

    const response = await draft();

    expect(response.status).toBe(503);
    const body = await response.text();
    expect(JSON.parse(body)).toMatchObject({ code: "extension:ai.err.cloud" });
    expect(body).not.toContain("sk-secret");
    expect(mocks.captureException).toHaveBeenCalledTimes(1);
    const [reported, extra] = mocks.captureException.mock.calls[0] ?? [];
    expect((reported as Error).cause).toBe(error);
    expect(extra).toMatchObject({ route: "/api/yovlo/draft" });
  });

  it("keeps the user's own daily limit a 429, with no alert", async () => {
    mocks.admit.mockResolvedValue(false);

    expect((await draft()).status).toBe(429);
    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.captureException).not.toHaveBeenCalled();
  });
});
