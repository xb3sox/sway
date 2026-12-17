import { describe, expect, it } from "vitest";

import { getInstallAction } from "./install-action";

describe("getInstallAction", () => {
  it("links to the waitlist when no store URL is set", () => {
    expect(getInstallAction([])).toEqual({
      external: false,
      href: "/waitlist",
      label: "getExtension.waitlist",
    });
  });

  it("links to the first configured store", () => {
    expect(
      getInstallAction([{ store: "edge", href: "https://example.com/edge" }]),
    ).toEqual({
      external: true,
      href: "https://example.com/edge",
      label: "getExtension.edge",
    });
  });
});
