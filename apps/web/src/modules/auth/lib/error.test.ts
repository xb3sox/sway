import { describe, expect, it } from "vitest";

import { describeFailure } from "~/lib/query/failure";

import { getAuthFailure, isPasskeyCancelled, toPasskeyError } from "./error";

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
  const NOT_ALLOWED =
    "The operation either timed out or was not allowed. See: https://www.w3.org/TR/webauthn-2/#sctn-privacy-considerations-client.";

  it.each(["ERROR_CEREMONY_ABORTED", "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY"])(
    "knows a closed prompt (%s)",
    (code) => {
      const error = toPasskeyError(
        { ...failure, code, message: NOT_ALLOWED },
        { isSent: false },
      );
      expect(isPasskeyCancelled(error)).toBe(true);
    },
  );

  it.each([
    ["ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED", "alreadyAdded"],
    ["ERROR_INVALID_RP_ID", "verificationFailed"],
    ["AUTH_CANCELLED", "verificationFailed"],
    ["UNKNOWN_ERROR", "verificationFailed"],
  ])("translates what the browser says (%s)", (code, key) => {
    const error = toPasskeyError({ ...failure, code }, { isSent: false });
    expect(isPasskeyCancelled(error)).toBe(false);
    expect(describeFailure(error).key).toBe(`auth:error.passkey.${key}`);
  });

  it.each(["AUTH_CANCELLED", "UNKNOWN_ERROR"])(
    "says we can't be reached when no answer came back (%s)",
    (code) => {
      for (const isAutoFill of [false, true]) {
        const error = toPasskeyError(
          { ...failure, code, message: "auth cancelled" },
          { isSent: true, isAutoFill },
        );
        expect(isPasskeyCancelled(error)).toBe(false);
        expect(describeFailure(error).key).toBe("common:error.offline");
      }
    },
  );

  it.each(["AUTH_CANCELLED", "ERROR_INVALID_DOMAIN"])(
    "keeps quiet about autofill (%s)",
    (code) => {
      const error = toPasskeyError(
        { ...failure, code },
        { isSent: false, isAutoFill: true },
      );
      expect(isPasskeyCancelled(error)).toBe(true);
    },
  );

  it("keeps what the server already translated", () => {
    const code = "auth:error.passkey.notFound";
    const error = toPasskeyError(
      { ...failure, code, message: "Not found" },
      { isSent: true },
    );
    expect(describeFailure(error)).toEqual({ key: code, message: "Not found" });
  });
});
