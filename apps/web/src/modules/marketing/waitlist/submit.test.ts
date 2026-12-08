import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.hoisted(() =>
  vi.fn<
    (args: { json: { email: string } }) => Promise<{
      ok: boolean;
      json: () => Promise<unknown>;
    }>
  >(),
);

vi.mock("~/lib/api/client", () => ({ api: { waitlist: { $post: post } } }));

const { joinWaitlist } = await import("./submit");

const reply = (ok: boolean, body: unknown) => ({
  ok,
  json: () => Promise.resolve(body),
});

describe("joinWaitlist", () => {
  beforeEach(() => post.mockReset());

  it("posts the email to the waitlist API", async () => {
    post.mockResolvedValue(reply(true, { ok: true }));
    expect(await joinWaitlist("a@example.com")).toBe(true);
    expect(post).toHaveBeenCalledWith(
      { json: { email: "a@example.com" } },
      undefined,
    );
  });

  it("reports a refused signup (rate limit, server error)", async () => {
    post.mockResolvedValue(
      reply(false, { message: "Too many", timestamp: "t", path: "/" }),
    );
    expect(await joinWaitlist("a@example.com")).toBe(false);
  });

  it("reports an unreadable response (proxy or network error page)", async () => {
    post.mockResolvedValue({
      ok: false,
      json: () => Promise.reject(new SyntaxError("Unexpected end of JSON")),
    });
    expect(await joinWaitlist("a@example.com")).toBe(false);
  });
});
