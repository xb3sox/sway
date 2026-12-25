import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const reportFailure = vi.hoisted(() =>
  vi.fn<(error: unknown, context: object) => void>(),
);
vi.mock("@workspace/monitoring-web/server", () => ({ reportFailure }));

const { logger } = await import("@workspace/shared/logger");
const { CALLBACK_FAILURES, logAuth, withAuthFailure } =
  await import("../failure");

describe("auth failures", () => {
  beforeEach(() => {
    reportFailure.mockReset();
    vi.spyOn(logger, "error").mockReturnValue();
  });

  it("hands over the error Better Auth logged and hid behind a 500", async () => {
    const error = new Error("database down");
    const response = new Response(null, { status: 500 });

    await expect(
      withAuthFailure(async () => {
        await Promise.resolve();
        logAuth("error", "Error", error);
        return response;
      }),
    ).resolves.toStrictEqual({ response, error });
    expect(logger.error).toHaveBeenCalledWith(
      "Error",
      expect.stringContaining("database down"),
    );
    expect(reportFailure).not.toHaveBeenCalled();
  });

  it("keeps the errors of two requests apart", async () => {
    const run = (name: string) =>
      withAuthFailure(async () => {
        await Promise.resolve();
        logAuth("error", name);
        await Promise.resolve();
        return new Response();
      });

    const results = await Promise.all([run("a"), run("b")]);
    expect(results.map(({ error }) => error)).toStrictEqual(["a", "b"]);
  });

  it.each([
    ["Failed to validate authorization code", "invalid_code"],
    ["Unable to get user info", "unable_to_get_user_info"],
    ["Unable to create OAuth user", "unable_to_create_user"],
    ["unable_to_create_session", "unable_to_create_session"],
  ])("reports a provider sign-in that broke: %s", (message, code) => {
    logAuth("error", message);

    expect(reportFailure).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      area: "sign-in",
      route: "/api/auth/callback/:id",
      code,
    });
  });

  it.each([
    "unable_to_x",
    "State not found",
    "invalid_code",
    "signup_disabled",
  ])("stays quiet for %s", (message) => {
    logAuth("error", message);
    expect(reportFailure).not.toHaveBeenCalled();
  });

  it("knows the messages this Better Auth version logs", () => {
    const folder = join(
      dirname(createRequire(import.meta.url).resolve("better-auth")),
      "oauth2",
    );
    const source =
      readFileSync(join(folder, "callback.mjs"), "utf8") +
      readFileSync(join(folder, "link-account.mjs"), "utf8");

    for (const message of Object.keys(CALLBACK_FAILURES)) {
      expect(source).toContain(message.replaceAll("_", " "));
    }
  });

  it("reports a background task, which no request can answer for", () => {
    const error = new Error("x");
    logAuth("error", "Failed to run background task:", error);

    expect(reportFailure).toHaveBeenCalledExactlyOnceWith(error, {
      area: "sign-in",
    });
  });
});
