import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vitest";

const reportFailure = vi.hoisted(() =>
  vi.fn<(error: unknown, context: object) => void>(),
);
vi.mock("@workspace/monitoring-web/server", () => ({ reportFailure }));
vi.mock("@workspace/shared/logger", () => ({
  logger: { error: vi.fn<(...args: unknown[]) => void>() },
}));
vi.mock("../email-budget", () => ({}));

const { afterAnswer, withEmailAdmission } = await import("../email-gate");

const api = {
  sendVerificationEmail: () => Promise.resolve(),
  requestPasswordReset: () => Promise.resolve(),
  sendVerificationOTP: () => Promise.resolve(),
  signUpEmail: () => Promise.resolve(new Response()),
};

/** A request whose work after the answer fails. */
const failLater = async (reason: Error) => {
  const fail = () => Promise.reject(reason);
  const handle = async () => {
    await Promise.resolve();
    afterAnswer(fail);
    return new Response("ok");
  };
  const response = await withEmailAdmission(handle, api);
  await new Promise((resolve) => setTimeout(resolve, 20));
  return response.status;
};

describe("work after the answer", () => {
  beforeEach(() => {
    reportFailure.mockReset();
  });

  it("tells the owner when it fails, and nobody else", async () => {
    const error = new Error("database down");
    expect(await failLater(error)).toBe(200);
    expect(reportFailure).toHaveBeenCalledExactlyOnceWith(error, {
      area: "sign-in",
    });
  });

  it("stays quiet when Better Auth only refuses", async () => {
    expect(await failLater(new APIError("BAD_REQUEST"))).toBe(200);
    expect(reportFailure).not.toHaveBeenCalled();
  });
});
