import { describe, expect, it, vi } from "vitest";
import * as z from "zod";

import { parsePublicEnv } from "./public-env";

import type { RawPublicEnv } from "./public-env";

vi.stubEnv("SKIP_ENV_VALIDATION", "1");
const { client, storeUrlSchema } = await import("../../env.config");

const required = {
  NEXT_PUBLIC_PRODUCT_NAME: "YOVLO",
  NEXT_PUBLIC_URL: "https://yovlo.example",
};

const keys = [
  "NEXT_PUBLIC_AUTH_PASSWORD",
  "NEXT_PUBLIC_AUTH_MAGIC_LINK",
  "NEXT_PUBLIC_AUTH_EMAIL_OTP",
  "NEXT_PUBLIC_AUTH_PASSKEY",
  "NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID",
  "NEXT_PUBLIC_PRODUCT_NAME",
  "NEXT_PUBLIC_URL",
  "NEXT_PUBLIC_DEFAULT_LOCALE",
  "NEXT_PUBLIC_THEME_MODE",
  "NEXT_PUBLIC_THEME_COLOR",
  "NEXT_PUBLIC_CHROME_STORE_URL",
  "NEXT_PUBLIC_EDGE_STORE_URL",
] as const;

const validated = (raw: RawPublicEnv) => {
  const parsed = z.object(client).parse(raw);
  return Object.fromEntries(keys.map((key) => [key, parsed[key]]));
};

describe("parsePublicEnv", () => {
  it("has the same defaults as env.config.ts", () => {
    // Theme colour: DESIGN.md's orange; env.config.ts's default follows on main.
    const { NEXT_PUBLIC_THEME_COLOR, ...defaults } = parsePublicEnv(required);
    const { NEXT_PUBLIC_THEME_COLOR: _color, ...expected } =
      validated(required);
    expect(NEXT_PUBLIC_THEME_COLOR).toBe("orange");
    expect(defaults).toEqual(expected);
  });

  it.each(["1", "true", "TRUE", "0", "false", "False", "", "yes"])(
    "reads %j as a boolean like env.config.ts",
    (value) => {
      const raw = {
        ...required,
        NEXT_PUBLIC_THEME_COLOR: "orange",
        NEXT_PUBLIC_AUTH_PASSWORD: value,
        NEXT_PUBLIC_AUTH_MAGIC_LINK: value,
        NEXT_PUBLIC_AUTH_EMAIL_OTP: value,
        NEXT_PUBLIC_AUTH_PASSKEY: value,
      };
      expect(parsePublicEnv(raw)).toEqual(validated(raw));
    },
  );

  it("passes set values through like env.config.ts", () => {
    const raw = {
      ...required,
      NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID: "client-id",
      NEXT_PUBLIC_DEFAULT_LOCALE: "ar",
      NEXT_PUBLIC_THEME_MODE: "dark",
      NEXT_PUBLIC_THEME_COLOR: "rose",
      NEXT_PUBLIC_CHROME_STORE_URL: "https://chromewebstore.google.com/x",
      NEXT_PUBLIC_EDGE_STORE_URL: "",
    };
    expect(parsePublicEnv(raw)).toEqual(validated(raw));
  });
});

describe("storeUrlSchema", () => {
  it("treats an empty value as unset", () => {
    expect(storeUrlSchema.parse("")).toBeUndefined();
    expect(storeUrlSchema.parse(undefined)).toBeUndefined();
  });

  it("accepts an https store URL", () => {
    const url = "https://chromewebstore.google.com/detail/yovlo/abc";
    expect(storeUrlSchema.parse(url)).toBe(url);
  });

  it("rejects anything that is not an https URL", () => {
    expect(storeUrlSchema.safeParse("not a url").success).toBe(false);
    expect(storeUrlSchema.safeParse("http://example.com").success).toBe(false);
    expect(storeUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
  });
});
