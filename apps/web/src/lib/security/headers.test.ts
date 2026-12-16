import { describe, expect, it } from "vitest";

import { getSecurityHeaders } from "./headers";

const toMap = (isProduction: boolean) =>
  new Map(
    getSecurityHeaders({ isProduction }).map(({ key, value }) => [key, value]),
  );

describe("getSecurityHeaders", () => {
  it("sends the baseline headers in every environment", () => {
    for (const isProduction of [true, false]) {
      const headers = toMap(isProduction);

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

  it("forces HTTPS in production only", () => {
    const production = toMap(true);
    expect(production.get("Strict-Transport-Security")).toBe(
      "max-age=63072000; includeSubDomains; preload",
    );
    expect(production.get("Content-Security-Policy")).toContain(
      "upgrade-insecure-requests",
    );

    const development = toMap(false);
    expect(development.has("Strict-Transport-Security")).toBe(false);
    expect(development.get("Content-Security-Policy")).not.toContain(
      "upgrade-insecure-requests",
    );
  });

  it("never sends a header twice", () => {
    const keys = getSecurityHeaders({ isProduction: true }).map(
      ({ key }) => key,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });
});
