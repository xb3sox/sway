import { describe, expect, it } from "vitest";

import { getSecurityHeaders } from "./headers";

const toMap = (forceHttps: boolean) =>
  new Map(
    getSecurityHeaders({ forceHttps }).map(({ key, value }) => [key, value]),
  );

describe("getSecurityHeaders", () => {
  it("sends the baseline headers in every environment", () => {
    for (const forceHttps of [true, false]) {
      const headers = toMap(forceHttps);

      expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(headers.get("X-Frame-Options")).toBe("DENY");
      expect(headers.get("Referrer-Policy")).toBe(
        "strict-origin-when-cross-origin",
      );
      expect(headers.get("Permissions-Policy")).toContain("camera=()");

      const csp = headers.get("Content-Security-Policy") ?? "";
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("base-uri 'self'");
      expect(csp).toContain("frame-ancestors 'none'");
    }
  });

  it("forces HTTPS only when asked", () => {
    const secure = toMap(true);
    expect(secure.get("Strict-Transport-Security")).toBe(
      "max-age=63072000; includeSubDomains; preload",
    );
    expect(secure.get("Content-Security-Policy")).toContain(
      "upgrade-insecure-requests",
    );

    const local = toMap(false);
    expect(local.has("Strict-Transport-Security")).toBe(false);
    expect(local.get("Content-Security-Policy")).not.toContain(
      "upgrade-insecure-requests",
    );
  });

  it("never sends a header twice", () => {
    const keys = getSecurityHeaders({ forceHttps: true }).map(({ key }) => key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
