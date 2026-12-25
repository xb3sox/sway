import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { onRequestError } from "@workspace/monitoring-web/server";

import { requestLog } from "../request-log";

vi.mock("@workspace/i18n/server", () => ({
  getTranslation: () => Promise.resolve({ t: (key: string) => key, i18n: {} }),
}));
vi.mock("@workspace/i18n", () => ({ isKey: () => true }));

const logger = vi.hoisted(() => ({
  info: vi.fn<(...args: unknown[]) => void>(),
  error: vi.fn<(...args: unknown[]) => void>(),
}));
vi.mock("@workspace/shared/logger", () => ({ logger }));

const { onError } = await import("../on-error");

const SECRETS = /s3cret|sam|\?/;

const logged = () =>
  [logger.info, logger.error]
    .flatMap((log) => log.mock.calls)
    .flat()
    .map((part) =>
      part instanceof Error ? `${part.stack} ${part.message}` : part,
    )
    .map((part) => (typeof part === "string" ? part : JSON.stringify(part)))
    .join("\n");

const app = new Hono<{ Variables: { locale: string } }>()
  .basePath("/api")
  .use(requestLog)
  .get("/auth/verify-email", (c) => c.text("ok"))
  .get("/auth/reset-password/:token", () => {
    throw new Error("Failed query: select 1\nparams: s3cret,sam@example.test");
  })
  .onError(onError);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("the server log", () => {
  it("holds the path of a request without its query", async () => {
    await app.request("/api/auth/verify-email?token=s3cret&email=sam@x.test");

    expect(logged()).toMatch(/<-- GET \/api\/auth\/verify-email$/m);
    expect(logged()).toMatch(/--> GET \/api\/auth\/verify-email .*200/);
    expect(logged()).not.toMatch(SECRETS);
  });

  it("holds no reset token when the request fails", async () => {
    await app.request("/api/auth/reset-password/s3cret?callbackURL=%2F");

    expect(logged()).toContain("Captured exception");
    expect(logged()).toContain("/api/auth/reset-password/");
    expect(logged()).toContain("Failed query: select 1");
    expect(logged()).not.toMatch(SECRETS);
  });

  it("holds the path of a failed page without its query", () => {
    onRequestError(
      new Error("render failed"),
      {
        path: "/auth/password/update?token=s3cret",
        method: "GET",
        headers: {},
      },
      {
        routerKind: "App Router",
        routePath: "/[locale]/auth/password/update",
        routeType: "render",
      },
    );

    expect(logged()).toContain("render failed");
    expect(logged()).toContain("/auth/password/update");
    expect(logged()).not.toMatch(SECRETS);
  });
});
