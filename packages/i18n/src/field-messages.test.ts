import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod";

import { fieldMessage } from "./field-messages";

import type { Locale } from "./types";

const message = (locale: Locale, schema: z.ZodType, value: unknown) =>
  schema.safeParse(value, { error: fieldMessage(locale) }).error?.issues[0]
    ?.message;

describe("without Intl.PluralRules", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("still loads, and explains a mistake in every language", async () => {
    vi.resetModules();
    vi.stubGlobal("Intl", {});
    const module = await import("./field-messages");
    const issue = { code: "too_small", origin: "string", minimum: 8 };
    expect(module.fieldMessage("en")(issue)).toBe("Use at least 8 characters.");
    expect(module.fieldMessage("ar")(issue)).toBe("استخدم 8 حرف على الأقل.");
  });
});

describe("field messages", () => {
  it.each([
    ["en", "Use at least 8 characters."],
    ["es", "Usa al menos 8 caracteres."],
    ["ar", "استخدم 8 أحرف على الأقل."],
  ] as const)("explains a short password in %s", (locale, text) => {
    expect(message(locale, z.string().min(8), "short")).toBe(text);
  });

  it.each([
    ["en", "Enter a valid email address."],
    ["es", "Escribe un correo electrónico válido."],
    ["ar", "أدخل بريدًا إلكترونيًا صحيحًا."],
  ] as const)("explains a wrong email in %s", (locale, text) => {
    expect(message(locale, z.email(), "nope@")).toBe(text);
  });

  it("uses the right Arabic plural", () => {
    const short = (min: number) => message("ar", z.string().min(min), "");
    expect(short(2)).toBe("استخدم حرفين على الأقل.");
    expect(short(6)).toBe("استخدم 6 أحرف على الأقل.");
    expect(short(11)).toBe("استخدم 11 حرفًا على الأقل.");
  });

  it("asks to fill in a field that may not be empty", () => {
    expect(message("en", z.string().min(1), "")).toBe("Fill in this field.");
  });

  it("explains a text that is too long", () => {
    expect(message("en", z.string().max(3), "four")).toBe(
      "Use 3 characters or fewer.",
    );
  });

  it("leaves every other problem, and a schema's own text, to zod", () => {
    expect(message("en", z.number().min(8), 1)).toMatch(/>=8/);
    expect(message("en", z.string().min(8, "Mine"), "x")).toBe("Mine");
  });
});
