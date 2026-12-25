import { describe, expect, it } from "vitest";

import { config } from "@workspace/i18n";

import { toPagePath } from "../return-path";

const ACTS = "api/auth/verify-email?token=x";
const PREFIXES = ["", ...config.locales.map((locale) => `/${locale}`)];

const nest = (path: string) => {
  const params = new URLSearchParams({
    link: "confirm-email",
    redirectTo: path,
  });
  return `/auth/error?${params.toString()}`;
};

describe("toPagePath", () => {
  // Every return path our apps ask for.
  it.each([
    "/",
    "/pricing",
    "/dashboard",
    "/dashboard/acme/members",
    "/dashboard/settings",
    "/dashboard/settings/security",
    "/dashboard/settings/account/email",
    "/auth/deleted",
    "/auth/delete-account",
    "/auth/password/update",
    "/auth/error",
    "/auth/error?link=magic-link&reason=spent&redirectTo=%2Fdashboard",
    "/auth/join?invitationId=1&email=a%40b.test",
  ])("keeps %s, in every language", (path) => {
    for (const prefix of PREFIXES) {
      const localized = path === "/" ? prefix || "/" : `${prefix}${path}`;
      expect(toPagePath(localized)).toBe(localized);
    }
  });

  it("writes a page name in another script the same way each time", () => {
    const path = `/dashboard/${encodeURIComponent("\u0641\u0631\u064a\u0642")}`;
    expect(toPagePath(path)).toBe(path);
    expect(toPagePath("/%64ashboard")).toBe("/dashboard");
  });

  describe.each(PREFIXES)("with the prefix %j", (prefix) => {
    it.each([
      `/${ACTS}`,
      `/API/auth/verify-email?token=x`,
      `/%61pi/auth/verify-email?token=x`,
      `/%2561pi/auth/verify-email?token=x`,
      `/api%2Fauth%2Fverify-email?token=x`,
      `/api%252Fauth%252Fverify-email`,
      `/./${ACTS}`,
      `//${ACTS}`,
      `/%2F${ACTS}`,
      `/dashboard/../${ACTS}`,
      `/dashboard/%2e%2e/${ACTS}`,
      `/dashboard/%252e%252e/${ACTS}`,
      `/dashboard/..%2f${ACTS}`,
      `/dashboard\\..\\${ACTS}`,
      `/dashboard/;/..;/${ACTS}`,
      `/dash\tboard`,
      "/dashboard/%",
      "/en/dashboard/../../api",
      "/_next/image?url=x",
      "/static/x",
      "/auth/login",
      "/auth/login?redirectTo=%2Fen%2Fapi",
      "/waitlist/unsubscribe?token=x",
      "/blog",
      "/admin",
      "/Dashboard",
      "/dashboards",
      "/auth/join/x",
    ])("refuses %j", (path) => {
      expect(toPagePath(`${prefix}${path}`)).toBeUndefined();
    });
  });

  it.each(["/EN/api", "/En/dashboard", "/fr/dashboard", "/en/ar/dashboard"])(
    "refuses the unknown language %s",
    (path) => {
      expect(toPagePath(path)).toBeUndefined();
    },
  );

  it("checks a return path inside a return path", () => {
    expect(toPagePath(nest(`/en/${ACTS}`))).toBe(
      "/auth/error?link=confirm-email",
    );
    expect(toPagePath(nest(nest(`/en/${ACTS}`)))).toBe(
      nest("/auth/error?link=confirm-email"),
    );
  });

  it("drops what a page doesn't read, and what is after #", () => {
    expect(toPagePath("/auth/join?invitationId=1&token=x#y")).toBe(
      "/auth/join?invitationId=1",
    );
    expect(toPagePath("/dashboard?checkout=1")).toBe("/dashboard");
  });

  it("is quick with 100 KB", () => {
    const start = performance.now();
    for (const part of ["/", "%25", "/a", "a", "?", "/auth/error?redirectTo="])
      expect(
        toPagePath(`/dashboard/${part.repeat(100_000 / part.length)}`),
      ).toBeUndefined();
    expect(performance.now() - start).toBeLessThan(500);
  });

  it.each([[["/dashboard", "/pricing"]], [[]], [{}], [1], [null], [undefined]])(
    "has no path for %j, which is not a text",
    (value) => {
      expect(toPagePath(value)).toBeUndefined();
    },
  );
});
