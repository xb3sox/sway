import { describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({}) as { EMAIL_DAILY_LIMIT?: unknown });
vi.mock("../../env", () => ({ env }));
vi.mock("@workspace/db/server", () => ({ db: {} }));
vi.mock("@workspace/email/server", () => ({
  sendEmail: vi.fn<() => Promise<void>>(),
}));

const { getAlertCount, getDailyCaps, getNetworkCap, normalizeMailbox } =
  await import("../email-budget");

describe("normalizeMailbox", () => {
  it.each([
    [" Sam@Example.com ", "sam@example.com"],
    ["sam+one@example.com", "sam@example.com"],
    ["s.a.m+one@googlemail.com", "sam@gmail.com"],
    ["s.a.m@example.com", "s.a.m@example.com"],
    ["+tag@example.com", "+tag@example.com"],
    ["not an email", "not an email"],
  ])("counts %s as %s", (email, mailbox) => {
    expect(normalizeMailbox(email)).toBe(mailbox);
  });
});

describe("getDailyCaps", () => {
  it("splits the day in two halves, on a 100-emails plan", () => {
    expect(getDailyCaps(90)).toEqual({
      "sign-up": 45,
      "sign-in": 45,
      forms: 9,
      invitations: 22,
    });
  });

  it.each([
    [45, 15],
    [5, 1],
    [2, 1],
  ])("lets one network take a third of %i: %i", (cap, share) => {
    expect(getNetworkCap(cap)).toBe(share);
  });

  // `SKIP_ENV_VALIDATION=1` hands over the raw variable.
  it.each([
    [undefined, 90],
    ["", 90],
    ["many", 90],
    ["0", 90],
    ["200", 200],
    [50, 50],
  ])("reads %j as %i without validation", (value, total) => {
    env.EMAIL_DAILY_LIMIT = value;
    const caps = getDailyCaps();
    expect(caps["sign-up"] + caps["sign-in"]).toBe(total);
  });

  it("adds up to the total and alerts before a pool is full, always", () => {
    for (let total = 10; total <= 1000; total++) {
      const { forms, invitations, ...pools } = getDailyCaps(total);
      expect(pools["sign-up"] + pools["sign-in"]).toBe(total);
      // New accounts always keep some of theirs.
      expect(forms + invitations).toBeLessThan(pools["sign-up"]);
      for (const cap of Object.values(pools)) {
        expect(getAlertCount(cap)).toBeGreaterThan(0);
        expect(getAlertCount(cap)).toBeLessThan(cap);
      }
    }
  });
});
