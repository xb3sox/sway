import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { BETA_EXTENSION_ID, betaManifest } from "./beta";

/** Chromium's rule: first 16 bytes of the key's SHA-256, written in a-p. */
const extensionId = (key: string) =>
  createHash("sha256")
    .update(Buffer.from(key, "base64"))
    .digest("hex")
    .slice(0, 32)
    .replace(/./g, (digit) => String.fromCharCode(97 + parseInt(digit, 16)));

describe("beta build", () => {
  it("has the fixed ID the server is told to accept", () => {
    expect(extensionId(betaManifest("1").key ?? "")).toBe(BETA_EXTENSION_ID);
  });

  it.each([undefined, "", "0", "false"])(
    "a store build has no key (flag %j)",
    (flag) => {
      expect(betaManifest(flag)).toEqual({});
    },
  );
});
