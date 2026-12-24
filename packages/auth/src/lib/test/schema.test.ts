import { describe, expect, it } from "vitest";

import { config, loadTranslation } from "@workspace/i18n";

import {
  changePasswordSchema,
  newPasswordSchema,
  PASSWORD_LENGTH,
  passwordLoginSchema,
  passwordSchema,
  registerSchema,
  updatePasswordSchema,
} from "../schema";

const email = "sam@example.com";
const shortest = "a".repeat(PASSWORD_LENGTH.min);
const longest = "a".repeat(PASSWORD_LENGTH.max);

/** Every form that sets a password. */
const setsPassword = {
  "sign-up": (password: string) =>
    registerSchema.safeParse({ email, password }).success,
  reset: (password: string) =>
    updatePasswordSchema.safeParse({ password }).success,
  "admin set": (password: string) =>
    newPasswordSchema.safeParse({ password }).success,
  change: (newPassword: string) =>
    changePasswordSchema.safeParse({ password: "old", newPassword }).success,
};

/** Every form that asks for the password somebody already has. */
const asksPassword = {
  "sign-in": (password: string) =>
    passwordLoginSchema.safeParse({ email, password }).success,
  confirm: (password: string) => passwordSchema.safeParse({ password }).success,
  change: (password: string) =>
    changePasswordSchema.safeParse({ password, newPassword: shortest }).success,
};

describe.each(Object.entries(setsPassword))("a new password: %s", (_, ok) => {
  it("has one rule: its length", () => {
    expect(ok(shortest)).toBe(true);
    expect(ok(longest)).toBe(true);
    expect(ok(shortest.slice(1))).toBe(false);
    expect(ok(`${longest}a`)).toBe(false);
  });
});

describe.each(Object.entries(asksPassword))(
  "the current password: %s",
  (_, ok) => {
    it("may be shorter than the rule for new ones", () => {
      expect(ok("old")).toBe(true);
      expect(ok("")).toBe(false);
    });
  },
);

it.each(config.locales)("the words in %s name that rule", async (locale) => {
  const words: unknown = await loadTranslation(locale, "auth");
  const { min, max } = PASSWORD_LENGTH;
  expect(words).toMatchObject({
    error: {
      credentials: {
        password: {
          tooShort: expect.stringContaining(String(min)),
          tooLong: expect.stringContaining(String(max)),
        },
      },
    },
    account: {
      password: {
        update: { description: expect.stringContaining(String(min)) },
      },
    },
  });
});
