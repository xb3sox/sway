import { beforeEach, describe, expect, it, vi } from "vitest";

const claim = vi.hoisted(() => vi.fn<() => Promise<{ id: string }[]>>());
const sendEmail = vi.hoisted(() =>
  vi.fn<(params: Record<string, unknown>) => Promise<void>>(),
);

const dropPassword = vi.hoisted(() => vi.fn<() => Promise<void>>());

vi.mock("@workspace/db/server", () => ({
  db: {
    insert: () => ({
      values: () => ({
        onConflictDoUpdate: () => ({ returning: claim }),
      }),
    }),
    select: () => ({ from: () => ({ where: () => [] }) }),
    delete: () => ({ where: dropPassword }),
  },
}));
// The shared limits have their own test, on a real database.
vi.mock("../email-budget", () => ({
  claimDailyEmail: () => Promise.resolve(true),
  claimMailbox: () => Promise.resolve(true),
  claimNetworkRequest: () => Promise.resolve(true),
  hashKey: (...parts: string[]) => parts.join(),
}));
vi.mock("@workspace/email/server", () => ({ sendEmail }));

const { notifyExistingAccount } = await import("../existing-account");

const user = {
  id: "user-1",
  email: "sam@example.com",
  emailVerified: true,
  createdAt: new Date(0),
};
const request = new Request(
  "https://evil.example/api/auth/sign-up/email?email=sam@example.com",
  { headers: { "x-url": "https://evil.example/auth/register" } },
);

describe("notifyExistingAccount", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_URL", "https://www.yovlo.co");
    sendEmail.mockReset().mockResolvedValue();
    dropPassword.mockReset().mockResolvedValue();
    claim.mockReset().mockResolvedValue([{ id: "claimed" }]);
  });

  it("emails the owner links to sign in and reset, on our own site", async () => {
    await notifyExistingAccount({ user }, request);

    expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        to: "sam@example.com",
        template: "existing-account",
        variables: {
          url: "https://www.yovlo.co/auth/login",
          resetUrl: "https://www.yovlo.co/auth/password/forgot",
        },
      }),
    );
  });

  it("stays quiet when the owner was emailed within the hour", async () => {
    claim.mockResolvedValue([]);
    await notifyExistingAccount({ user }, request);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("sends nothing when the limit can't be checked", async () => {
    claim.mockRejectedValue(new Error("connection refused"));
    await expect(notifyExistingAccount({ user }, request)).rejects.toThrow(
      "connection refused",
    );
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("drops the password of an unconfirmed account, even without an email", async () => {
    claim.mockResolvedValue([]);
    await notifyExistingAccount(
      { user: { ...user, emailVerified: false } },
      request,
    );
    expect(dropPassword).toHaveBeenCalledOnce();
  });

  it("keeps the password of a confirmed account", async () => {
    await notifyExistingAccount({ user }, request);
    expect(dropPassword).not.toHaveBeenCalled();
  });
});
