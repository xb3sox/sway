import type { Locale } from "./types";

/** The parts of a zod issue the messages below read. */
interface FieldIssue {
  readonly code?: string;
  readonly origin?: string;
  readonly format?: string;
  readonly minimum?: number | bigint;
  readonly maximum?: number | bigint;
}

interface FieldMessages {
  readonly required: string;
  readonly email: string;
  readonly min: (count: number) => string;
  readonly max: (count: number) => string;
}

// Made on first use: not every JavaScript engine has Intl.PluralRules.
let arabicPlural: Intl.PluralRules | undefined;

const arabicForm = (count: number) => {
  if (!("PluralRules" in Intl)) return "other";
  arabicPlural ??= new Intl.PluralRules("ar");
  return arabicPlural.select(count);
};

const arabicCharacters = (count: number) => {
  switch (arabicForm(count)) {
    case "one":
      return "حرفًا واحدًا";
    case "two":
      return "حرفين";
    case "few":
      return `${count} أحرف`;
    case "many":
      return `${count} حرفًا`;
    default:
      return `${count} حرف`;
  }
};

const messages: Record<Locale, FieldMessages> = {
  en: {
    required: "Fill in this field.",
    email: "Enter a valid email address.",
    min: (count) => `Use at least ${count} characters.`,
    max: (count) => `Use ${count} characters or fewer.`,
  },
  es: {
    required: "Rellena este campo.",
    email: "Escribe un correo electrónico válido.",
    min: (count) => `Usa al menos ${count} caracteres.`,
    max: (count) => `Usa ${count} caracteres como máximo.`,
  },
  ar: {
    required: "املأ هذا الحقل.",
    email: "أدخل بريدًا إلكترونيًا صحيحًا.",
    min: (count) => `استخدم ${arabicCharacters(count)} على الأقل.`,
    max: (count) => `استخدم ${arabicCharacters(count)} كحد أقصى.`,
  },
};

/**
 * Plain words for the mistakes people make in a form field. Zod's own text
 * ("Too small: expected string to have >=8 characters") is written for
 * developers, in every language. Any other issue returns undefined, so zod's
 * message for the locale is used.
 */
export const fieldMessage =
  (locale: Locale) =>
  (issue: FieldIssue): string | undefined => {
    const text = messages[locale];

    if (issue.code === "invalid_format" && issue.format === "email") {
      return text.email;
    }
    if (issue.origin !== "string") {
      return undefined;
    }
    if (issue.code === "too_small") {
      const minimum = Number(issue.minimum);
      return minimum === 1 ? text.required : text.min(minimum);
    }
    return issue.code === "too_big"
      ? text.max(Number(issue.maximum))
      : undefined;
  };
