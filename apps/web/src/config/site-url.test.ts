import { afterEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("SKIP_ENV_VALIDATION", "1");
const { client } = await import("../../env.config");

const isValid = (value?: string) =>
  client.NEXT_PUBLIC_URL.safeParse(value).success;

describe("NEXT_PUBLIC_URL", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(["https://www.yovlo.co", "https://yovlo-git-x.vercel.app/"])(
    "takes %s in production",
    (value) => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("VERCEL_ENV", "production");
      expect(isValid(value)).toBe(true);
    },
  );

  it.each([
    undefined,
    "",
    "www.yovlo.co",
    "http://www.yovlo.co",
    "ftp://www.yovlo.co",
    "javascript:alert(1)",
    "yovlo://www.yovlo.co",
    "https://yovlo",
    "https://203.0.113.7",
    "https://[2001:db8::1]",
    "https://www.yovlo.co:8443",
    "https://sam:pw@www.yovlo.co",
    "https://www.yovlo.co@evil.example/",
    "https://www.yovlo.co/en",
    "https://www.yovlo.co?x=1",
  ])("refuses %j in production", (value) => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isValid(value)).toBe(false);
  });

  it("takes localhost for development and tests, not for the real site", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "");
    expect(isValid("http://localhost:3100")).toBe(true);
    vi.stubEnv("VERCEL_ENV", "production");
    expect(isValid("http://localhost:3100")).toBe(false);
    vi.stubEnv("NODE_ENV", "development");
    expect(isValid("http://192.168.1.5:3000")).toBe(true);
  });
});
