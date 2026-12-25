import { beforeEach, describe, expect, it, vi } from "vitest";

const admit = vi.hoisted(() => vi.fn<(key: string) => Promise<boolean>>());
const claimShare = vi.hoisted(() => vi.fn<() => Promise<boolean>>());

vi.mock("../modules/waitlist/queries", () => ({
  admitWaitlistAttempt: admit,
}));
vi.mock("@workspace/auth/email-budget", () => ({
  claimFormEmail: claimShare,
}));
const env = vi.hoisted(() => ({ BETTER_AUTH_SECRET: "first-test-value" }));
vi.mock("../env", () => ({ env }));
const report = vi.hoisted(() => vi.fn<(...args: unknown[]) => void>());
vi.mock("@workspace/shared/logger", () => ({ logger: { error: report } }));
vi.mock("@workspace/monitoring-web/server", () => ({ reportFailure: report }));

const { admitFormEmail, admitFormSubmission } = await import("./form-limit");
const { clientKey } = await import("../modules/waitlist/client");

const client = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });

describe("admitFormSubmission", () => {
  beforeEach(() => {
    admit.mockReset().mockResolvedValue(true);
    claimShare.mockReset().mockResolvedValue(true);
  });

  it("keys each form apart from the others and the waitlist", async () => {
    await admitFormSubmission("contact", client);
    await admitFormSubmission("feedback", client);
    const [contact, feedback] = admit.mock.calls.map(([key]) => key);
    const waitlist = clientKey("waitlist", client);
    expect(new Set([contact, feedback, waitlist]).size).toBe(3);
    expect(contact).not.toContain("203.0.113.7");
  });

  it("keys a client with our secret, so the address can't be guessed back", () => {
    const first = clientKey("contact", client);
    expect(clientKey("contact", client)).toBe(first);
    env.BETTER_AUTH_SECRET = "second-test-value";
    expect(clientKey("contact", client)).not.toBe(first);
  });

  it("refuses once the client is over the limit", async () => {
    admit.mockResolvedValue(false);
    expect(await admitFormSubmission("feedback", client)).toBe("tooMany");
  });

  it("logs why the database failed, without the client's key", async () => {
    const key = clientKey("contact", client);
    const cause = new Error("connection refused");
    admit.mockRejectedValue(
      new Error(`Failed query: insert\nparams: ${key}`, { cause }),
    );
    await admitFormSubmission("contact", client);
    expect(report.mock.calls).toEqual([
      ["[contact] rate limit unavailable", cause],
      [cause, { area: "server" }],
    ]);
  });

  it("takes none of the day's emails before the form is checked", async () => {
    expect(await admitFormSubmission("contact", client)).toBe("admitted");
    expect(claimShare).not.toHaveBeenCalled();
  });

  it("fails closed when the limit can't be checked", async () => {
    admit.mockRejectedValue(
      Object.assign(new Error("relation does not exist"), { code: "42P01" }),
    );
    expect(await admitFormSubmission("contact", client)).toBe("failed");
    admit.mockRejectedValue(new Error("connection refused"));
    expect(await admitFormSubmission("contact", client)).toBe("failed");
  });
});

describe("admitFormEmail", () => {
  it("refuses once the forms' share of the day is used up", async () => {
    claimShare.mockReset().mockResolvedValueOnce(true).mockResolvedValue(false);
    expect(await admitFormEmail("contact")).toBe(true);
    expect(await admitFormEmail("contact")).toBe(false);
  });

  it("fails closed when the share can't be checked", async () => {
    claimShare.mockReset().mockRejectedValue(new Error("lock timeout"));
    expect(await admitFormEmail("feedback")).toBe(false);
  });
});
