import { beforeEach, describe, expect, it, vi } from "vitest";

const claimEmail = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
const sendEmail = vi.hoisted(() => vi.fn<() => Promise<void>>());

vi.mock("../email-limit", () => ({ claimEmail }));
vi.mock("@workspace/email/server", () => ({ sendEmail }));
vi.mock("@workspace/shared/logger", () => ({
  logger: { error: vi.fn<(...args: unknown[]) => void>() },
}));

const { sendConfirmEmail } = await import("../confirm-email");

const data = {
  user: { id: "user-1", email: "sam@example.com" },
  url: "http://localhost:3000/api/auth/verify-email?token=t&callbackURL=/",
};
const from = (path: string) =>
  new Request(`http://localhost:3000/api/auth${path}`);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("sendConfirmEmail", () => {
  beforeEach(() => {
    sendEmail.mockReset().mockResolvedValue();
    claimEmail.mockReset().mockResolvedValue(false);
  });

  it("answers before a slow send finishes", async () => {
    sendEmail.mockReturnValue(new Promise(() => {}));
    await sendConfirmEmail(data, from("/send-verification-email"));
    await settle();
    expect(sendEmail).toHaveBeenCalledOnce();
  });

  it("doesn't fail the request when the send fails", async () => {
    sendEmail.mockRejectedValue(new Error("provider down"));
    await expect(
      sendConfirmEmail(data, from("/send-verification-email")),
    ).resolves.toBeUndefined();
    await settle();
  });

  it("limits only the links asked for by signing in", async () => {
    await sendConfirmEmail(data, from("/sign-in/email"));
    await settle();
    expect(sendEmail).not.toHaveBeenCalled();

    await sendConfirmEmail(data, from("/sign-up/email"));
    await settle();
    expect(sendEmail).toHaveBeenCalledOnce();
  });
});
