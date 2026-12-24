import { beforeEach, describe, expect, it, vi } from "vitest";

const reportFailure = vi.hoisted(() =>
  vi.fn<(error: unknown, context: object) => void>(),
);
vi.mock("@workspace/monitoring-web/server", () => ({ reportFailure }));

const { logger } = await import("@workspace/shared/logger");
const { logAuth, withAuthFailure } = await import("../failure");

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
    expect(logger.error).toHaveBeenCalledWith("Error", error);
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

  it("reports a background task, which no request can answer for", () => {
    const error = new Error("x");
    logAuth("error", "Failed to run background task:", error);

    expect(reportFailure).toHaveBeenCalledExactlyOnceWith(error, {
      area: "sign-in",
    });
  });
});
