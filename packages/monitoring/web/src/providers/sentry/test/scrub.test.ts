import { defaultStackParser as parse } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";

import { allowEvent, scrubText, toEvent } from "../scrub";

const toText = (error: unknown) =>
  JSON.stringify(toEvent(error, { area: "server", route: "/api/test" }, parse));

const named = (name: string, message: string, extra: object = {}) =>
  Object.assign(new Error(message), { name }, extra);

/** Real shapes of errors this server throws, with a person's data inside. */
const LEAKS: [string, unknown, string[]][] = [
  [
    "a failed query with its values",
    named(
      "DrizzleQueryError",
      'Failed query: insert into "user" ("name", "email") values ($1, $2)\nparams: Anna Smith,anna@example.com,Meet me at the pier',
      {
        cause: named(
          "PostgresError",
          'duplicate key value violates unique constraint "user_email_unique"',
          {
            code: "23505",
            detail: "Key (email)=(anna@example.com) already exists.",
            query: "insert into user",
            parameters: ["Anna Smith"],
          },
        ),
      },
    ),
    ["Anna", "Smith", "example.com", "pier", "already exists"],
  ],
  [
    "a refused recipient",
    named(
      "Error",
      "Can't send mail - all recipients were rejected: 550 5.1.1 <anna.smith+tag@mail.example.com>: Recipient address rejected",
      { rejected: ["anna.smith+tag@mail.example.com"], code: "EENVELOPE" },
    ),
    ["anna", "example.com"],
  ],
  [
    "an AI provider error with the whole prompt",
    named("AI_APICallError", "Your input about Anna and the pier was flagged", {
      url: "https://api.openai.com/v1/responses",
      statusCode: 400,
      requestBodyValues: { input: "Anna said: see you at the pier" },
      responseBody: "Anna said: see you at the pier",
      responseHeaders: { "set-cookie": "__cf_bm=abc" },
    }),
    ["Anna", "pier", "openai.com", "__cf_bm"],
  ],
  [
    "an AI retry error quoting the last error",
    named(
      "AI_RetryError",
      "Failed after 3 attempts. Last error: Anna said hi",
      {
        lastError: named("AI_APICallError", "Anna said hi", {
          statusCode: 429,
        }),
      },
    ),
    ["Anna"],
  ],
  [
    "chat text that is not JSON",
    new SyntaxError(
      `Unexpected token 'H', "Hey Anna, free tonight?" is not valid JSON`,
    ),
    ["Anna", "tonight"],
  ],
  [
    "a cut-off quote",
    new Error('Bad value "Hey Anna, free ton'),
    ["Anna", "free"],
  ],
  [
    "a rejected key",
    new Error("Incorrect API key provided: sk-proj-Ab12********wxyz."),
    ["sk-proj", "wxyz"],
  ],
  [
    "a link with a token",
    new Error(
      "GET https://user:pw@yovlo.co/auth/verify?token=s3cr3tvalue&email=anna%40example.com failed",
    ),
    ["s3cr3t", "anna", "pw@", "verify"],
  ],
  [
    "headers and cookies",
    new Error(
      "Rejected authorization: Bearer abc.def cookie: yovlo.session_token=Zm9v; theme=dark from 203.0.113.9 and 2001:db8::ff00:42:8329",
    ),
    ["abc.def", "Zm9v", "dark", "203.0", "2001:db8"],
  ],
  [
    "provider and user ids",
    new Error(
      "No such customer: cus_NffrFeUfNV2Hib, whsec_abcdefgh, user 0b9f7a3e-5a55-4b1e-9d53-0a1b2c3d4e5f, call +49 170 1234567, eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln",
    ),
    ["Nffr", "whsec_a", "0b9f7a3e", "1234567", "eyJ"],
  ],
  ["a thrown object", { email: "anna@example.com" }, ["anna"]],
  ["a thrown string", "no mailbox for anna@example.com", ["anna"]],
];

describe("toEvent", () => {
  it.each(LEAKS)("removes personal data from %s", (_name, error, secrets) => {
    const text = toText(error);

    for (const secret of secrets) {
      expect(text).not.toContain(secret);
    }
  });

  it("keeps what the owner needs to find the fault", () => {
    const event = toEvent(
      named("PostgresError", 'relation "yovlo_draft_call" does not exist', {
        code: "42P01",
      }),
      { area: "drafts", route: "/api/yovlo/draft" },
      parse,
    );
    const [exception] = event.exception?.values ?? [];

    expect(event.tags).toStrictEqual({
      area: "drafts",
      route: "/api/yovlo/draft",
    });
    expect(exception?.type).toBe("PostgresError");
    expect(exception?.value).toBe(
      'relation "yovlo_draft_call" does not exist (code 42P01)',
    );
    expect(exception?.stacktrace?.frames?.at(-1)?.filename).toMatch(
      /^packages\/monitoring\/web\/.+scrub\.test\.ts$/,
    );
  });

  it("keeps the status of an AI provider error, not its text", () => {
    const event = toEvent(
      named("AI_APICallError", "Anna said hi", { statusCode: 429 }),
      { area: "drafts" },
      parse,
    );

    expect(event.exception?.values?.[0]?.value).toBe(
      "[text removed] (status 429)",
    );
  });

  it("puts the cause first, as Sentry expects", () => {
    const error = new Error("outer", { cause: new TypeError("inner") });

    expect(
      toEvent(error, { area: "server" }, parse).exception?.values?.map(
        ({ type }) => type,
      ),
    ).toStrictEqual(["TypeError", "Error"]);
  });

  it("survives a cause that points at itself", () => {
    const error = new Error("loop");
    error.cause = error;

    expect(
      toEvent(error, { area: "server" }, parse).exception?.values,
    ).toHaveLength(1);
  });

  it("never reads a message line as a stack frame", () => {
    const event = toEvent(
      new Error("first\n    at Anna's place (the pier:12:30)\n at pier:1:2"),
      { area: "server" },
      parse,
    );
    const text = JSON.stringify(event.exception?.values?.[0]?.stacktrace);

    expect(text).not.toContain("Anna");
    expect(text).not.toContain("pier");
  });

  it("drops message lines from the stack even if the message changed", () => {
    const error = new Error("first\n at pier (Anna:12:30)");
    error.message = "changed";

    expect(toText(error)).not.toContain("Anna");
  });

  it("removes the home folder from file names", () => {
    const error = new Error("x");
    error.stack = "Error: x\n    at run (/home/anna/yovlo/job.js:1:2)";

    const text = toText(error);
    expect(text).toContain("job.js");
    expect(text).not.toContain("anna");
  });
});

describe("scrubText", () => {
  it("leaves plain words alone", () => {
    expect(scrubText("Could not send email!")).toBe("Could not send email!");
  });

  it.each(["a", "a1", "=(", "a@", "1 ", "a:", '"a'])(
    "stays fast on a huge message of %o",
    (part) => {
      const start = performance.now();
      scrubText(part.repeat(500_000));
      expect(performance.now() - start).toBeLessThan(250);
    },
  );

  it("limits the length", () => {
    expect(scrubText("word ".repeat(200)).length).toBeLessThanOrEqual(300);
  });
});

describe("allowEvent", () => {
  it("rebuilds the event from known fields only", () => {
    const allowed = allowEvent({
      type: undefined,
      event_id: "1",
      timestamp: 2,
      release: "r",
      environment: "e",
      server_name: "annas-laptop",
      transaction: "/users/anna",
      message: "anna",
      user: { id: "u", ip_address: "203.0.113.9" },
      request: { url: "/?q=anna", cookies: { a: "b" }, headers: { a: "b" } },
      breadcrumbs: [{ message: "Sending email to anna@example.com" }],
      contexts: { runtime: { name: "anna" } },
      extra: { body: "anna" },
      modules: { anna: "1" },
      tags: { area: "email", route: "/api/x", user: "anna" },
      exception: {
        values: [
          {
            type: "Error",
            value: "x",
            mechanism: { type: "generic", data: { a: "anna" } },
            stacktrace: {
              frames: [
                {
                  filename: "a.js",
                  function: "f",
                  lineno: 1,
                  vars: { name: "anna" },
                  context_line: "const anna = 1",
                },
              ],
            },
          },
        ],
      },
    });

    expect(JSON.stringify(allowed)).not.toContain("anna");
    expect(Object.keys(allowed).toSorted()).toStrictEqual([
      "environment",
      "event_id",
      "exception",
      "fingerprint",
      "level",
      "platform",
      "release",
      "tags",
      "timestamp",
      "type",
    ]);
  });
});
