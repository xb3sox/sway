import { describe, expect, it } from "vitest";

import { redact } from "../redact";

describe("redact", () => {
  it.each([
    [
      "<-- GET /api/auth/verify-email?token=s3cret&callbackURL=%2F",
      "<-- GET /api/auth/verify-email",
    ],
    [
      "--> GET /api/auth/magic-link/verify?a='&token=s3cret 302 5ms",
      "--> GET /api/auth/magic-link/verify 302 5ms",
    ],
    [
      "/api/auth/reset-password/s3cret?callbackURL=%2F",
      "/api/auth/reset-password/<token>",
    ],
    ["Sign-up attempt for sam@example.test", "Sign-up attempt for <email>"],
    ["/api/users/sam%40example.test", "/api/users/<email>"],
    [
      "Failed query: select 1\nparams: sam,s3cret",
      "Failed query: select 1\n<values hidden>",
    ],
    ["--> POST /api/yovlo/draft 200 1s", "--> POST /api/yovlo/draft 200 1s"],
  ])("writes %j as %j", (text, expected) => {
    expect(redact(text)).toBe(expected);
  });

  it("keeps the code, the place and the cause of an error", () => {
    const cause = Object.assign(new Error("550 <sam@example.test> unknown"), {
      code: "EENVELOPE",
    });
    const text = redact(new Error("insert\nparams: s3cret", { cause }));

    expect(text).toContain("Error: insert");
    expect(text).toContain("Error [EENVELOPE]: 550 <<email>> unknown");
    expect(text).toMatch(/redact\.test\.ts:\d+:\d+/);
    expect(text).not.toMatch(/s3cret|sam@/);
  });

  it("keeps the reason of a failed query, not the address or the values", () => {
    const text = redact(
      new Error('Failed query: insert into "user"\nparams: 1,Sam', {
        cause: new Error("Key (email)=(sam@example.test) already exists."),
      }),
    );

    expect(text).toContain('Error: Failed query: insert into "user"');
    expect(text).toContain("Key (email)=(<email>) already exists.");
    expect(text).not.toMatch(/1,Sam|sam@/);
  });

  it("hides values that look cleaned already", () => {
    expect(redact("insert\nparams: <hidden>\ns3cret")).not.toContain("s3cret");
  });

  it("changes nothing the second time", () => {
    const text = redact(
      new Error("insert\nparams: s3cret", { cause: new Error("ECONNREFUSED") }),
    );
    expect(text).toContain("ECONNREFUSED");
    expect(redact(text)).toBe(text);
  });

  it("survives an error that causes itself", () => {
    const error = new Error("loop");
    error.cause = error;
    expect(redact(error)).toContain("loop");
  });

  it("never throws, whatever it is given", () => {
    const hostile = new Proxy(new Error("x"), {
      get: () => {
        throw new Error("no");
      },
    });
    expect(redact(hostile)).toBe("Unreadable error");
  });

  it.each([
    ["one long word", "a".repeat(100_000)],
    ["words with no end", "a@".repeat(50_000)],
    ["encoded signs", "%40".repeat(33_000)],
    ["dots", ".".repeat(100_000)],
    ["question marks", "?".repeat(100_000)],
    ["slashes", "/reset-password/".repeat(6000)],
    ["spaces", " ".repeat(100_000)],
    ["params", "params:".repeat(14_000)],
    ["fake places", "\n    at a (b:1:1".repeat(6000)],
    ["colons", `\n    at ${":1".repeat(50_000)}`],
  ])("is quick with 100 KB of %s", (_, text) => {
    const start = performance.now();
    redact(text);
    redact(`Invalid callbackURL: https://a.test/${text}`);
    redact(new Error(text, { cause: new Error(text) }));
    redact({ [text]: text });
    expect(performance.now() - start).toBeLessThan(500);
  });

  it("cuts a long text without leaving half a secret", () => {
    for (let size = 9950; size < 10_050; size++) {
      const text = redact(`${"x ".repeat(size / 2)} sam.smith@example.test`);
      expect(text).not.toMatch(/sam|smith/);
      expect(text.length).toBeLessThan(10_100);
    }
    expect(redact(`GET /a?${"x".repeat(100_000)}`)).toMatch(/^GET \/a/);
  });

  it("takes no places from the message of an error", () => {
    const error = new Error("no\n    at s3cret (/a.js:1:1)");
    expect(redact(error).match(/s3cret/g)).toHaveLength(1);
    expect(redact(error)).toMatch(/redact\.test\.ts:\d+/);
  });

  it("looks inside objects and lists", () => {
    expect(
      redact({
        status: 500,
        to: ["sam@example.test"],
        inner: { path: "/a?token=s3cret", error: new Error("params: s3cret") },
      }),
    ).toEqual({
      status: 500,
      to: ["<email>"],
      inner: {
        path: "/a",
        error: expect.stringContaining("<values hidden>"),
      },
    });
  });

  it("leaves other values alone", () => {
    expect([500, true, null, undefined].map((item) => redact(item))).toEqual([
      500,
      true,
      null,
      undefined,
    ]);
  });
});
