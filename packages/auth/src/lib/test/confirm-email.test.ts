import { beforeEach, describe, expect, it, vi } from "vitest";

const claimEmail = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
const sendEmail = vi.hoisted(() => vi.fn<() => Promise<void>>());

vi.mock("../email-limit", () => ({ claimEmail }));
// The shared limits have their own test, on a real database.
vi.mock("../email-budget", () => ({
  claimDailyEmail: () => Promise.resolve(true),
  claimMailbox: () => Promise.resolve(true),
  claimNetworkRequest: () => Promise.resolve(true),
}));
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
/** Sign-in asks for a link only when the password is right. */
const signIn = () => sendConfirmEmail(data, from("/sign-in/email"));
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

  it("answers a sign-in at once, as for a wrong password", async () => {
    claimEmail.mockResolvedValue(true);
    sendEmail.mockReturnValue(new Promise(() => {}));
    expect(signIn).toThrow(
      expect.objectContaining({
        statusCode: 401,
        body: expect.objectContaining({ code: "INVALID_EMAIL_OR_PASSWORD" }),
      }),
    );
    await settle();
    expect(sendEmail).toHaveBeenCalledOnce();
  });

  it("limits only the links asked for by signing in", async () => {
    expect(signIn).toThrow("Invalid email or password");
    await settle();
    expect(sendEmail).not.toHaveBeenCalled();

    await sendConfirmEmail(data, from("/sign-up/email"));
    await settle();
    expect(sendEmail).toHaveBeenCalledOnce();
  });
});
