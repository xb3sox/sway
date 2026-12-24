import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.hoisted(() =>
  vi.fn<
    (args: { json: { email: string; locale?: string } }) => Promise<{
      ok: boolean;
      json: () => Promise<unknown>;
    }>
  >(),
);

const unsubscribe = vi.hoisted(() =>
  vi.fn<
    (args: { query: { token: string } }) => Promise<{
      ok: boolean;
      json: () => Promise<unknown>;
    }>
  >(),
);

vi.mock("~/lib/api/client", () => ({
  api: { waitlist: { $post: post, unsubscribe: { $post: unsubscribe } } },
}));

const { joinWaitlist, leaveWaitlist } = await import("./submit");

const reply = (ok: boolean, body: unknown) => ({
  ok,
  json: () => Promise.resolve(body),
});

describe("joinWaitlist", () => {
  beforeEach(() => post.mockReset());

  it("posts the email and the page language to the waitlist API", async () => {
    post.mockResolvedValue(reply(true, { ok: true }));
    expect(await joinWaitlist("a@example.com", "ar")).toBe(true);
    expect(post).toHaveBeenCalledWith(
      { json: { email: "a@example.com", locale: "ar" } },
      undefined,
    );
  });

  it("reports a refused signup (rate limit, server error)", async () => {
    post.mockResolvedValue(
      reply(false, { message: "Too many", timestamp: "t", path: "/" }),
    );
    expect(await joinWaitlist("a@example.com", "en")).toBe(false);
  });

  it("reports an unreadable response (proxy or network error page)", async () => {
    post.mockResolvedValue({
      ok: false,
      json: () => Promise.reject(new SyntaxError("Unexpected end of JSON")),
    });
    expect(await joinWaitlist("a@example.com", "en")).toBe(false);
  });
});

describe("leaveWaitlist", () => {
  it("posts the link's token, and reports a failure", async () => {
    unsubscribe.mockResolvedValue(reply(true, { ok: true }));
    expect(await leaveWaitlist("t")).toBe(true);
    expect(unsubscribe).toHaveBeenCalledWith(
      { query: { token: "t" } },
      undefined,
    );
    unsubscribe.mockResolvedValue(
      reply(false, { message: "Down", timestamp: "t", path: "/" }),
    );
    expect(await leaveWaitlist("t")).toBe(false);
  });
});
