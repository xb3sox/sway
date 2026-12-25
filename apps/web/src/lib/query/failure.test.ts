import { describe, expect, it } from "vitest";

import { describeFailure } from "./failure";

/** What `authClient` throws for an answer that is not OK. */
const refused = (status: number, error: unknown, statusText = "") =>
  Object.assign(new Error(statusText || String(status)), {
    status,
    statusText,
    error,
  });

describe("describeFailure", () => {
  it.each([
    new TypeError("Failed to fetch"),
    new TypeError("NetworkError when attempting to fetch resource."),
    new TypeError("Load failed"),
  ])("says we can't be reached for %o", (error) => {
    expect(describeFailure(error)).toEqual({ key: "common:error.offline" });
  });

  it("says to wait after too many tries", () => {
    const error = refused(429, {
      message: "Too many requests. Please try again later.",
    });
    expect(describeFailure(error)).toEqual({ key: "common:error.tooMany" });
  });

  it("says how long a lock really is", () => {
    const code = "auth:error.twoFactor.accountTemporarilyLocked";
    expect(describeFailure(refused(429, { code, message: "x" })).key).toBe(
      code,
    );
  });

  it.each(["UNAUTHORIZED", "SESSION_EXPIRED", "SESSION_NOT_FRESH"])(
    "asks to sign in again (%s)",
    (code) => {
      expect(
        describeFailure(refused(401, { code, message: "Unauthorized" })),
      ).toEqual({ key: "common:error.signInAgain" });
    },
  );

  it("says why an account must stay", () => {
    const error = refused(400, {
      code: "ACCOUNT_DELETION_BLOCKED",
      message: "English",
    });
    expect(describeFailure(error)).toEqual({
      key: "auth:error.accountDeletionBlocked",
    });
  });

  it.each([{ code: "SOME_NEW_CODE", message: "English" }, { message: "Raw" }])(
    "never shows words nobody translated (%o)",
    (answer) => {
      expect(describeFailure(refused(400, answer))).toEqual({
        key: "common:error.general",
      });
    },
  );

  it.each([
    refused(500, { code: "common:error.general", message: "Oops" }),
    refused(502, "<html>Bad gateway</html>", "Bad Gateway"),
    refused(504, undefined),
  ])("takes the blame for a server error (%o)", (error) => {
    expect(describeFailure(error)).toEqual({ key: "common:error.server" });
  });

  it("keeps the reason a server error names", () => {
    const code = "billing:error.checkout";
    expect(describeFailure(refused(503, { code, message: "No" }))).toEqual({
      key: code,
      message: "No",
    });
  });

  it("passes on why a request was refused", () => {
    const code = "auth:error.credentials.wrong";
    expect(
      describeFailure(refused(401, { code, message: "Wrong" }, "Unauthorized")),
    ).toEqual({ key: code, message: "Wrong" });
  });

  it("never shows a bare status", () => {
    expect(describeFailure(refused(401, undefined, "Unauthorized"))).toEqual({
      key: "common:error.general",
    });
  });

  it("keeps the words of an error of our own", () => {
    expect(describeFailure(new Error("Too big"))).toEqual({
      key: "common:error.general",
      message: "Too big",
    });
    expect(describeFailure({ error: new Error("Inner") })).toEqual({
      key: "common:error.general",
      message: "Inner",
    });
  });

  it.each([null, undefined, "x", {}])("has words even for %o", (error) => {
    expect(describeFailure(error)).toEqual({ key: "common:error.general" });
  });
});
