import { describe, expect, it } from "vitest";

import { describeFailure } from "~/lib/query/failure";

import { getAuthFailure, toPasskeyError } from "./error";

describe("getAuthFailure", () => {
  it("reads the status and the code of a refused request", () => {
    const error = Object.assign(new Error("Bad Request"), {
      status: 400,
      error: { code: "INVALID_TOKEN", message: "Invalid token" },
    });
    expect(getAuthFailure(error)).toEqual({
      status: 400,
      code: "INVALID_TOKEN",
    });
  });

  it.each([new Error("offline"), null, undefined, "x", { error: "x" }])(
    "says nothing about %o",
    (error) => {
      const { status, code } = getAuthFailure(error);
      expect([status, code]).toEqual([undefined, undefined]);
    },
  );
});

describe("toPasskeyError", () => {
  const failure = { status: 400, statusText: "Bad Request" };

  it("translates what the server never saw", () => {
    const error = toPasskeyError({
      ...failure,
      code: "AUTH_CANCELLED",
      message: "auth cancelled",
    });
    expect(error.message).toBe("auth cancelled");
    expect(describeFailure(error).key).toBe("auth:error.authCancelled");
  });

  it("keeps what the server already translated", () => {
    const code = "auth:error.passkey.notFound";
    const error = toPasskeyError({ ...failure, code, message: "Not found" });
    expect(describeFailure(error)).toEqual({ key: code, message: "Not found" });
  });
});
