import { describe, expect, it } from "vitest";

import { contactPrefill } from "./prefill";

describe("contactPrefill", () => {
  it("starts the message with the extension version and locale", () => {
    expect(contactPrefill("?source=extension&version=1.4.0&locale=ar")).toBe(
      "YOVLO extension 1.4.0 · ar\n\n",
    );
  });

  it("ignores other sources and anything that is not a version or locale", () => {
    expect(contactPrefill("")).toBe("");
    expect(contactPrefill("?source=web&version=1.4.0&locale=ar")).toBe("");
    expect(contactPrefill("?source=extension&version=<script>&locale=ar")).toBe(
      "",
    );
    expect(contactPrefill("?source=extension&version=1.4.0&locale=xx")).toBe(
      "",
    );
  });
});
