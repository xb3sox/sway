import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  send: vi.fn<(args: unknown) => Promise<void>>(),
}));

vi.mock("@workspace/email/server", () => ({ sendEmail: mocks.send }));

const { sendLaunchEmail } = await import("../launch");

const TOKEN = crypto.randomUUID();

describe("waitlist launch email", () => {
  beforeEach(() => mocks.send.mockReset().mockResolvedValue());

  it("writes in the reader's language with a one-click unsubscribe", async () => {
    await sendLaunchEmail(
      {
        email: "reader@example.test",
        locale: "ar",
        unsubscribeToken: TOKEN,
      },
      "https://yovlo.test",
    );
    expect(mocks.send).toHaveBeenCalledExactlyOnceWith({
      to: "reader@example.test",
      template: "waitlist-launch",
      locale: "ar",
      variables: {
        url: "https://yovlo.test/ar",
        unsubscribeUrl: `https://yovlo.test/ar/waitlist/unsubscribe?token=${TOKEN}`,
      },
      headers: {
        "List-Unsubscribe": `<https://yovlo.test/api/waitlist/unsubscribe?token=${TOKEN}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
  });

  it("falls back to English for an entry with no language", async () => {
    await sendLaunchEmail(
      { email: "old@example.test", locale: null, unsubscribeToken: TOKEN },
      "https://yovlo.test",
    );
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({ locale: "en" }),
    );
  });
});
