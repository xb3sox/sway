import { beforeEach, describe, expect, it, vi } from "vitest";

const admit = vi.hoisted(() => vi.fn<(key: string) => Promise<boolean>>());

vi.mock("../modules/waitlist/queries", () => ({
  admitWaitlistAttempt: admit,
}));
const report = vi.hoisted(() => vi.fn<(...args: unknown[]) => void>());
vi.mock("@workspace/shared/logger", () => ({ logger: { error: report } }));
vi.mock("@workspace/monitoring-web/server", () => ({ reportFailure: report }));

const { admitFormSubmission } = await import("./form-limit");
const { clientKey } = await import("../modules/waitlist/client");

const client = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });

describe("admitFormSubmission", () => {
  beforeEach(() => {
    admit.mockReset().mockResolvedValue(true);
  });

  it("keys each form apart from the others and the waitlist", async () => {
    await admitFormSubmission("contact", client);
    await admitFormSubmission("feedback", client);
    const [contact, feedback] = admit.mock.calls.map(([key]) => key);
    const waitlist = await clientKey("waitlist", client);
    expect(new Set([contact, feedback, waitlist]).size).toBe(3);
    expect(contact).not.toContain("203.0.113.7");
  });

  it("refuses once the client is over the limit", async () => {
    admit.mockResolvedValue(false);
    expect(await admitFormSubmission("feedback", client)).toBe("tooMany");
  });

  it("logs why the database failed, without the client's key", async () => {
    const key = await clientKey("contact", client);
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

  it("fails closed when the limit can't be checked", async () => {
    admit.mockRejectedValue(
      Object.assign(new Error("relation does not exist"), { code: "42P01" }),
    );
    expect(await admitFormSubmission("contact", client)).toBe("failed");
    admit.mockRejectedValue(new Error("connection refused"));
    expect(await admitFormSubmission("contact", client)).toBe("failed");
  });
});
