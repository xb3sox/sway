export const Locale = {
  EN: "en",
  AR: "ar",
  ES: "es",
} as const;

export type Locale = (typeof Locale)[keyof typeof Locale];

export const LocaleLabel: Record<Locale, string> = {
  [Locale.EN]: "English",
  [Locale.AR]: "العربية",
  [Locale.ES]: "Español",
} as const;

export const RtlLocales: ReadonlySet<string> = new Set([Locale.AR]);

export type { ParseKeys, TFunction } from "i18next";
