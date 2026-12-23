import { describe, expect, it } from "vitest";

import { getDeviceLabel, hasKnownAddress } from "./device-label";
describe("session labels", () => {
  it("uses Edge rather than Chrome on Windows", () =>
    expect(
      getDeviceLabel(
        "Mozilla/5.0 (Windows NT 10.0) Chrome/149.0 Safari/537.36 Edg/149.0",
      ),
    ).toBe("Edge · Windows"));
  it("uses iPhone instead of macOS", () =>
    expect(
      getDeviceLabel(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18 like Mac OS X) Version/18.0 Mobile Safari/604.1",
      ),
    ).toBe("Safari · iPhone"));
  it("does not invent a device or IP", () => {
    expect(getDeviceLabel(null)).toBe("");
    expect(hasKnownAddress("0000:0000:0000:0000:0000:0000:0000:0000")).toBe(
      false,
    );
    expect(hasKnownAddress("::")).toBe(false);
    expect(hasKnownAddress("192.0.2.1")).toBe(true);
  });
});
