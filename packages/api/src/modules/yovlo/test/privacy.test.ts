import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { inspect } from "node:util";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Chats never reach the server's log, its alerts or its answers. The real
 * AI SDK runs against a fake network, so its errors are the real ones: they
 * carry the whole request. No paid provider is ever reached.
 */
const logged = vi.hoisted(() => {
  const lines: unknown[][] = [];
  // Before any import: the logger keeps the console functions it finds.
  for (const level of [
    "log",
    "info",
    "warn",
    "error",
    "debug",
    "trace",
  ] as const) {
    console[level] = (...args: unknown[]) => void lines.push(args);
  }
  vi.stubEnv("OPENAI_API_KEY", "sk-planted-key-9f3a");
  return lines;
});

const reported = vi.hoisted(() => vi.fn<(...args: unknown[]) => void>());

vi.mock("@workspace/monitoring-web/server", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("@workspace/monitoring-web/server")>();
  return {
    ...real,
    captureException: (...args: Parameters<typeof real.captureException>) => {
      reported(...args);
      real.captureException(...args);
    },
  };
});
vi.mock("@workspace/i18n/server", () => ({
  getTranslation: () => Promise.resolve({ t: (key: string) => key, i18n: {} }),
}));
vi.mock("@workspace/i18n", () => ({ isKey: () => true }));
vi.mock("../queries", () => ({
  admitDraft: () => Promise.resolve(1),
  releaseDraft: () => Promise.resolve(),
  countFailure: () => Promise.resolve(),
  tooManyFailures: () => Promise.resolve(false),
}));
vi.mock("../../../env", () => ({
  env: { YOVLO_DRAFT_MODEL: "m", YOVLO_DRAFT_MAX_OUTPUT_TOKENS: 100 },
}));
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

const { yovloRouter } = await import("../router");
const { onError } = await import("../../../utils/on-error");

const app = new Hono<{ Variables: { locale: string } }>()
  .basePath("/api")
  .route("/yovlo", yovloRouter)
  .onError(onError);

const SECRETS = [
  "Zyxwvuta Quillfeather",
  "meet me behind the blue lighthouse",
  "Persona-Ozymandias-77",
  "echoed-by-provider-5521",
  "sk-planted-key-9f3a",
];
const [name, chat, system, echo, key] = SECRETS;

/** A provider refusal that quotes the request back, as some do. */
const refusal = (status: number) => () =>
  Promise.resolve(
    Response.json(
      {
        error: {
          message: `${echo}: ${name} said "${chat}" (${key})`,
          type: "invalid_request_error",
          param: null,
          code: null,
        },
      },
      { status, headers: { "retry-after-ms": "1" } },
    ),
  );

const thrown = (error: () => Error) => async () => {
  throw error();
};

const planted = () => new Error(`${echo}: ${name} ${chat}`);

describe("a failed draft leaks nothing", () => {
  const network = vi.fn<typeof fetch>();

  beforeEach(() => {
    logged.length = 0;
    reported.mockClear();
    vi.stubGlobal("fetch", network);
    network.mockReset();
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["refuses our key", refusal(401), 401],
    ["has no credit", refusal(402), 402],
    ["limits us", refusal(429), 429],
    ["is down", refusal(500), 500],
    ["times out", thrown(() => new DOMException(chat, "TimeoutError")), null],
    ["is aborted", thrown(() => new DOMException(chat, "AbortError")), null],
    [
      "drops the network",
      thrown(
        () =>
          new TypeError("fetch failed", {
            cause: Object.assign(planted(), { code: "ECONNRESET" }),
          }),
      ),
      null,
    ],
    ["throws anything", thrown(planted), null],
    ["answers nonsense", () => Promise.resolve(new Response(chat)), 200],
  ])(
    "when the provider %s",
    async (_case, answer, status) => {
      network.mockImplementation(answer);

      const response = await app.request("/api/yovlo/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system,
          prompt: `Their name: ${name}\nTheir last message: "${chat}"`,
        }),
      });

      expect(network).toHaveBeenCalled();
      expect(response.status).toBe(503);
      expect(reported).toHaveBeenCalledTimes(1);
      const out = [await response.text(), inspect(logged, { depth: 20 })]
        .concat(inspect(reported.mock.calls, { depth: 20, showHidden: true }))
        .join("\n");
      expect(logged.length).toBeGreaterThan(0);
      for (const secret of SECRETS) expect(out).not.toContain(secret);
      // The alert can still tell what happened.
      const [failure] = reported.mock.calls[0] ?? [];
      const cause = (failure as Error).cause as { statusCode?: number };
      expect(cause.statusCode ?? null).toBe(status);
    },
    30_000,
  );
});
