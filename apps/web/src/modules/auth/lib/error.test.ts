import { describe, expect, it } from "vitest";

import { getAuthFailure } from "./error";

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
