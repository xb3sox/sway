import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmailTemplate } from "..";

const mocks = vi.hoisted(() => ({
  send: vi.fn<() => Promise<void>>(),
  reportFailure: vi.fn<(error: unknown, context: object) => void>(),
}));
vi.mock("../providers", () => ({ strategy: { send: mocks.send } }));
vi.mock("@workspace/monitoring-web/server", () => ({
  reportFailure: mocks.reportFailure,
}));

const { sendEmail } = await import("../server");

const send = () =>
  sendEmail({
    to: "anna@example.com",
    template: EmailTemplate.RESET_PASSWORD,
    variables: { url: "https://yovlo.test/reset" },
  });

describe("sendEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockReturnValue();
    vi.spyOn(console, "info").mockReturnValue();
  });

  it("reports a failed email and still fails for the caller", async () => {
    const error = new Error("provider down");
    mocks.send.mockRejectedValue(error);

    await expect(send()).rejects.toBe(error);
    expect(mocks.reportFailure).toHaveBeenCalledExactlyOnceWith(error, {
      area: "email",
    });
  });

  it("reports nothing when the email is sent", async () => {
    mocks.send.mockResolvedValue();

    await send();
    expect(mocks.reportFailure).not.toHaveBeenCalled();
  });
});
