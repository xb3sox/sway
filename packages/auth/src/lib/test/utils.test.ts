import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toMemberRole } from "../../rbac";
import { MemberRole, UserRole } from "../../types";
import {
  generateName,
  getAllRolesAtOrAbove,
  getAllRolesAtOrBelow,
  getSiteUrl,
  getTrustedOrigins,
  getUrl,
  hasAdminPermission,
  toReturnPath,
} from "../utils";

import type { User } from "../../types";

const SITE = "https://www.yovlo.test";
const RESET_PAGE = "/auth/password/update";

const verify = (host: string, callbackURL: string) =>
  `${host}/api/auth/verify-email?token=ours&callbackURL=${encodeURIComponent(callbackURL)}`;

describe("getUrl", () => {
  it.each([
    ["/verify-email?token=real", "/api/auth/verify-email"],
    ["/api/auth/verify-email?token=real", "/api/auth/verify-email"],
    ["/reset-password/real?x=1", "/api/auth/reset-password/real"],
    ["//evil.example/verify-email?token=real", "/api/auth/verify-email"],
  ])("completes a link made outside a request: %s", (url, pathname) => {
    vi.stubEnv("NEXT_PUBLIC_URL", SITE);
    const result = getUrl({ url });
    expect(result.origin).toBe(SITE);
    expect(result.pathname).toBe(pathname);
  });

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_URL", SITE);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("keeps our route, token and return path", () => {
    expect(
      getUrl({
        url: verify(SITE, "/auth/join?invitationId=1&email=a%40b.test"),
        type: "confirm-email",
      }).toString(),
    ).toBe(
      `${verify(SITE, "/auth/join?invitationId=1&email=a%40b.test")}&type=confirm-email`,
    );
  });

  it.each([
    "https://evil.example",
    "https://appleid.apple.com",
    "http://www.yovlo.test",
    "https://www.yovlo.test:8443",
    "https://sam:pw@evil.example",
  ])("replaces the host %s with ours", (host) => {
    expect(getUrl({ url: verify(host, "/dashboard") }).toString()).toBe(
      verify(SITE, "/dashboard"),
    );
  });

  it("carries only the parameters we know, the first of each", () => {
    const url = getUrl({
      url: `${verify(SITE, "/")}&token=theirs&next=https://evil.example#x`,
    });
    expect(url.toString()).toBe(verify(SITE, "/"));
  });

  it("checks every return path of a sign-in link", () => {
    const url = getUrl({
      url: `${SITE}/api/auth/magic-link/verify?token=ours&callbackURL=%2Fdashboard&newUserCallbackURL=https%3A%2F%2Fevil.example&errorCallbackURL=%2Fauth%2Ferror`,
    });
    expect(Object.fromEntries(url.searchParams)).toEqual({
      token: "ours",
      callbackURL: "/dashboard",
      errorCallbackURL: "/auth/error",
    });
  });

  it("falls back to the page a link needs", () => {
    for (const query of ["", "?callbackURL=", "?callbackURL=//evil.example"]) {
      const url = getUrl({
        url: `https://evil.example/api/auth/reset-password/ours${query}`,
        fallback: RESET_PAGE,
      });
      expect(url.toString()).toBe(
        `${SITE}/api/auth/reset-password/ours?callbackURL=${encodeURIComponent(RESET_PAGE)}`,
      );
    }
  });
});

describe("toReturnPath", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_URL", SITE);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["/", "/"],
    ["/ar/dashboard?tab=1#top", "/ar/dashboard"],
    ["/dashboard/settings/security", "/dashboard/settings/security"],
    [`${SITE}/dashboard`, "/dashboard"],
  ])("keeps %s", (value, path) => {
    expect(toReturnPath(value)).toBe(path);
  });

  it.each([
    null,
    "",
    "dashboard",
    "//evil.example",
    "///evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "/x/..//evil.example",
    "/%2Fevil.example",
    "/%2f%2fevil.example",
    "/%5Cevil.example",
    "/%252F%252Fevil.example",
    "/%25252F%25252Fevil.example",
    "/%09/evil.example",
    "/%",
    "/api/auth/sign-out",
    "/x/../api/auth/sign-out",
    "/%61pi/auth/sign-out",
    "https://evil.example/dashboard",
    "https://appleid.apple.com/auth",
    `${SITE}.evil.example/`,
    `${SITE}@evil.example/`,
    "https://sam:pw@www.yovlo.test/dashboard",
    `${SITE}:8443/dashboard`,
    "http://www.yovlo.test/dashboard",
    "javascript:alert(1)",
    "data:text/html,x",
    "chrome-extension://abcdefghijklmnopabcdefghijklmnop/page.html",
    "yovlo://dashboard",
  ])("refuses %j", (value) => {
    expect(toReturnPath(value)).toBeUndefined();
  });
});

describe("getSiteUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("gives a page on the configured site", () => {
    vi.stubEnv("NEXT_PUBLIC_URL", `${SITE}/`);
    expect(getSiteUrl("/auth/join").toString()).toBe(`${SITE}/auth/join`);
  });

  it("stays on our site whatever the path", () => {
    vi.stubEnv("NEXT_PUBLIC_URL", SITE);
    for (const path of ["//evil.example", "@evil.example", ".evil.example"]) {
      expect(getSiteUrl(path).origin).toBe(SITE);
    }
  });

  it("refuses to guess the site in production", () => {
    vi.stubEnv("NEXT_PUBLIC_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => getSiteUrl()).toThrow("NEXT_PUBLIC_URL");
  });
});

describe("generateName", () => {
  it("should generate name from email", () => {
    expect(generateName("john.doe@example.com")).toBe("john.doe");
  });

  it.each([[undefined, null, "john.doe@example.com"]])(
    "should fallback to Anonymous if email is empty",
    (email) => {
      expect(generateName(email)).toBe("Anonymous");
    },
  );
});

describe("getAllRolesAtOrBelow", () => {
  it.each([
    [MemberRole.OWNER, [MemberRole.MEMBER, MemberRole.ADMIN, MemberRole.OWNER]],
    [MemberRole.MEMBER, [MemberRole.MEMBER]],
  ])("should return correct roles for %s", (inputRole, expectedRoles) => {
    const roles = getAllRolesAtOrBelow(inputRole);
    expect(roles).toEqual(expectedRoles);
  });
});

describe("getAllRolesAtOrAbove", () => {
  it.each([
    [MemberRole.OWNER, [MemberRole.OWNER]],
    [
      MemberRole.MEMBER,
      [MemberRole.MEMBER, MemberRole.ADMIN, MemberRole.OWNER],
    ],
  ])("should return correct roles for %s", (inputRole, expectedRoles) => {
    const roles = getAllRolesAtOrAbove(inputRole);
    expect(roles).toEqual(expectedRoles);
  });
});

describe("hasAdminPermission", () => {
  it("should return true if user has ADMIN role", () => {
    const user = { role: UserRole.ADMIN } as User;
    expect(hasAdminPermission(user)).toBe(true);
  });

  it("should return true if user has multiple roles including ADMIN", () => {
    const user = { role: `${UserRole.USER},${UserRole.ADMIN}` } as User;
    expect(hasAdminPermission(user)).toBe(true);
  });

  it("should return false if user does not have ADMIN role", () => {
    const user = { role: UserRole.USER } as User;
    expect(hasAdminPermission(user)).toBe(false);
  });

  it("should return false if user is missing role", () => {
    const user = {} as User;
    expect(hasAdminPermission(user)).toBe(false);
  });
});

describe("toMemberRole", () => {
  it.each(Object.values(MemberRole).map((role) => [role]))(
    "should return same role if valid (%s)",
    (role) => {
      expect(toMemberRole(role)).toBe(role);
    },
  );

  it.each([[undefined], [123], [{}], [null], ["superuser"]])(
    "should default to MEMBER if unknown input is provided",
    (input) => {
      expect(toMemberRole(input)).toBe(MemberRole.MEMBER);
    },
  );
});

describe("getTrustedOrigins", () => {
  const CHROME_ID = "abcdefghijklmnopabcdefghijklmnop";
  const EDGE_ID = "ponmlkjihgfedcbaponmlkjihgfedcba";

  it("lists exact extension origins for configured store IDs", () => {
    const origins = getTrustedOrigins({
      NODE_ENV: "production",
      CHROME_EXTENSION_ID: CHROME_ID,
      EDGE_EXTENSION_ID: EDGE_ID,
    });
    expect(origins).toContain(`chrome-extension://${CHROME_ID}`);
    expect(origins).toContain(`chrome-extension://${EDGE_ID}`);
    expect(origins).not.toContain("chrome-extension://");
    expect(origins).not.toContain("turbostarter://");
  });

  it("accepts a comma-separated list of IDs, each as an exact origin", () => {
    const THIRD_ID = "aaaabbbbccccddddeeeeffffgggghhhh";
    const origins = getTrustedOrigins({
      NODE_ENV: "production",
      CHROME_EXTENSION_ID: `${CHROME_ID}, ${THIRD_ID},`,
      EDGE_EXTENSION_ID: `${EDGE_ID},${CHROME_ID}`,
    });
    expect(origins.filter((o) => o.startsWith("chrome-extension:"))).toEqual([
      `chrome-extension://${CHROME_ID}`,
      `chrome-extension://${THIRD_ID}`,
      `chrome-extension://${EDGE_ID}`,
    ]);
  });

  it.each([
    "*",
    "chrome-extension://*",
    `${CHROME_ID}*`,
    CHROME_ID.slice(0, 31),
    `${CHROME_ID}a`,
    `${CHROME_ID} ${EDGE_ID}`,
    CHROME_ID.toUpperCase(),
    `chrome-extension://${CHROME_ID}`,
  ])("drops the invalid list entry %j and keeps the valid one", (invalid) => {
    const origins = getTrustedOrigins({
      NODE_ENV: "production",
      CHROME_EXTENSION_ID: `${invalid},${EDGE_ID}`,
    });
    expect(origins.filter((o) => o.startsWith("chrome-extension:"))).toEqual([
      `chrome-extension://${EDGE_ID}`,
    ]);
  });

  it("never trusts the bare extension prefix when IDs are missing or invalid", () => {
    const origins = getTrustedOrigins({
      NODE_ENV: "production",
      CHROME_EXTENSION_ID: "",
      EDGE_EXTENSION_ID: "not-an-id",
    });
    expect(origins.some((o) => o.startsWith("chrome-extension://"))).toBe(
      false,
    );
  });

  it("trusts the mobile scheme only when configured", () => {
    expect(
      getTrustedOrigins({ NODE_ENV: "production", MOBILE_APP_SCHEME: "yovlo" }),
    ).toContain("yovlo://");
    expect(
      getTrustedOrigins({ NODE_ENV: "production", MOBILE_APP_SCHEME: "x://" }),
    ).not.toContain("x://://");
  });
});
