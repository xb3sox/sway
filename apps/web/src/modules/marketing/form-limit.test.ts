import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  admit: vi.fn<(form: string, headers: Headers) => Promise<string>>(),
  admitEmail: vi.fn<(form: string) => Promise<boolean>>(),
  send: vi.fn<(input: unknown) => Promise<void>>(),
}));

vi.mock("@workspace/api/lib/form-limit", () => ({
  admitFormSubmission: mocks.admit,
  admitFormEmail: mocks.admitEmail,
}));
vi.mock("@workspace/email/server", () => ({ sendEmail: mocks.send }));
vi.mock("@workspace/email", () => ({
  EmailTemplate: { CONTACT_FORM: "contact" },
}));
vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers({ "x-real-ip": "203.0.113.7" })),
}));
vi.mock("../../../env.config", () => ({
  default: { CONTACT_EMAIL: "team@example.com" },
}));

const { sendContactForm } = await import("./contact/actions");
const { sendUninstallFeedback } = await import("./goodbye/actions");

const forms = [
  {
    form: "contact",
    submit: sendContactForm,
    data: {
      topic: "billing",
      name: "Sam",
      email: "sam@example.com",
      message: "Hello there",
    },
  },
  {
    form: "feedback",
    submit: sendUninstallFeedback,
    data: { reason: "other", message: "Bye" },
  },
] as const;

describe.each(forms)("$form action rate limit", ({ form, submit, data }) => {
  beforeEach(() => {
    mocks.admit.mockReset().mockResolvedValue("admitted");
    mocks.admitEmail.mockReset().mockResolvedValue(true);
    mocks.send.mockReset().mockResolvedValue();
  });

  it("checks the limit for this form and client before mailing", async () => {
    expect(await submit(data)).toEqual({ error: null });
    expect(mocks.admit).toHaveBeenCalledOnce();
    const [scope, headers] = mocks.admit.mock.calls[0]!;
    expect(scope).toBe(form);
    expect(headers.get("x-real-ip")).toBe("203.0.113.7");
    expect(mocks.send).toHaveBeenCalledOnce();
  });

  it.each(["tooMany", "failed"])(
    "sends nothing when the limit says %s",
    async (admission) => {
      mocks.admit.mockResolvedValue(admission);
      expect(await submit(data)).toEqual({ error: admission });
      expect(mocks.send).not.toHaveBeenCalled();
    },
  );

  it("says so when the email can't be sent", async () => {
    mocks.send.mockRejectedValue(new Error("connect ECONNREFUSED"));
    expect(await submit(data)).toEqual({ error: "failed" });
  });

  it("counts invalid submissions against the limit too", async () => {
    expect(await submit({})).toEqual({ error: "invalid" });
    expect(mocks.admit).toHaveBeenCalledOnce();
    // But they take none of the day's emails.
    expect(mocks.admitEmail).not.toHaveBeenCalled();
  });

  it("sends nothing once the forms' emails for today are used up", async () => {
    mocks.admitEmail.mockResolvedValue(false);
    expect(await submit(data)).toEqual({ error: "failed" });
    expect(mocks.admitEmail).toHaveBeenCalledExactlyOnceWith(form);
    expect(mocks.send).not.toHaveBeenCalled();
  });
});

it("mails the contact topic so it lands in the subject", async () => {
  mocks.admit.mockReset().mockResolvedValue("admitted");
  mocks.admitEmail.mockReset().mockResolvedValue(true);
  mocks.send.mockReset().mockResolvedValue();
  await sendContactForm(forms[0].data);
  expect(mocks.send).toHaveBeenCalledWith(
    expect.objectContaining({
      variables: expect.objectContaining({ topic: "billing" }),
    }),
  );
});
