import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmailTemplate } from "..";

const sendMail = vi.hoisted(() => vi.fn<() => Promise<void>>());
const logger = vi.hoisted(() => ({
  info: vi.fn<(...args: unknown[]) => void>(),
  error: vi.fn<(...args: unknown[]) => void>(),
}));
const env = vi.hoisted(() => ({
  EMAIL_FROM: "hello@yovlo.test",
  NODEMAILER_HOST: "" as string,
  RESEND_API_KEY: "re_test",
}));

vi.mock("nodemailer", () => ({ createTransport: () => ({ sendMail }) }));
vi.mock("../providers/resend-or-smtp/env", () => ({
  env,
  preset: { id: "test" },
}));
vi.mock("@workspace/shared/logger", () => ({ logger }));

const { sendEmail } = await import("../server");

const TO = "anna@example.test";
const LINK = "https://yovlo.test/api/auth/reset-password/s3cret?callbackURL=/";

const send = () =>
  sendEmail({
    to: TO,
    template: EmailTemplate.RESET_PASSWORD,
    variables: { url: LINK },
  });

const logged = () =>
  [logger.info, logger.error]
    .flatMap((log) => log.mock.calls)
    .flat()
    .map((part) =>
      part instanceof Error
        ? JSON.stringify(part, Object.getOwnPropertyNames(part))
        : JSON.stringify(part),
    )
    .join("\n");

const expectNoSecrets = () => {
  expect(logged()).toContain(EmailTemplate.RESET_PASSWORD);
  expect(logged()).not.toMatch(/anna|s3cret|yovlo\.test/);
};

/** The id on every line about this email. */
const ids = () => [...logged().matchAll(/"id":"([^"]+)"/g)].map(([, id]) => id);

const failWith = async (promise: Promise<unknown>) => {
  const error: unknown = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  if (!(error instanceof Error)) throw new Error("It did not fail");
  return error;
};

describe("the email log", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendMail.mockReset().mockResolvedValue();
    env.NODEMAILER_HOST = "";
  });

  it("names the template and an id when an email is sent", async () => {
    env.NODEMAILER_HOST = "smtp.test";
    await send();

    expectNoSecrets();
    expect(ids()).toHaveLength(2);
    expect(new Set(ids()).size).toBe(1);
  });

  it("gives Resend's code, not its words", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        Response.json(
          { name: "validation_error", message: `Can't send to ${TO}` },
          { status: 403 },
        ),
      ),
    );
    const error = await failWith(send());

    expect(error.message).not.toContain(TO);
    expect(error).toMatchObject({ code: "validation_error", statusCode: 403 });
    expect(logged()).toContain("validation_error");
    expectNoSecrets();
    expect(new Set(ids()).size).toBe(1);
  });

  it("survives an answer that is not JSON", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("<html>", { status: 502 })),
    );
    expect(await failWith(send())).toMatchObject({ statusCode: 502 });
    expect(logged()).toContain("502");
    expectNoSecrets();
  });

  it("gives the mail server's code, not its words", async () => {
    env.NODEMAILER_HOST = "smtp.test";
    sendMail.mockRejectedValue(
      Object.assign(new Error(`550 <${TO}> unknown`), {
        code: "EENVELOPE",
        responseCode: 550,
        rejected: [TO],
      }),
    );
    const error = await failWith(send());

    expect(
      JSON.stringify(error, Object.getOwnPropertyNames(error)),
    ).not.toContain(TO);
    expect(error).toMatchObject({ code: "EENVELOPE", statusCode: 550 });
    expect(logged()).toContain("EENVELOPE");
    expectNoSecrets();
  });
});
