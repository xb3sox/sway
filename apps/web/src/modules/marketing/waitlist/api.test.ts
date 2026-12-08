import { beforeEach, describe, expect, it, vi } from "vitest";

import { WaitlistResult, joinWaitlist } from "./api";

const post = vi.hoisted(() =>
  vi.fn<
    (args: { json: { email: string } }) => Promise<{
      ok: boolean;
      status: number;
    }>
  >(),
);

vi.mock("~/lib/api/client", () => ({
  api: { waitlist: { $post: post } },
}));

describe("joinWaitlist (form submit)", () => {
  beforeEach(() => {
    post.mockReset();
  });

  it("posts the email to the waitlist API", async () => {
    post.mockResolvedValue({ ok: true, status: 200 });
    expect(await joinWaitlist("ada@example.com")).toBe(WaitlistResult.JOINED);
    expect(post).toHaveBeenCalledWith({ json: { email: "ada@example.com" } });
  });

  it("reports a rate limit apart from other failures", async () => {
    post.mockResolvedValue({ ok: false, status: 429 });
    expect(await joinWaitlist("ada@example.com")).toBe(
      WaitlistResult.RATE_LIMITED,
    );
  });

  it("reports a server error as an error, not success", async () => {
    post.mockResolvedValue({ ok: false, status: 503 });
    expect(await joinWaitlist("ada@example.com")).toBe(WaitlistResult.ERROR);
  });

  it("reports a network failure as an error", async () => {
    post.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await joinWaitlist("ada@example.com")).toBe(WaitlistResult.ERROR);
  });
});
