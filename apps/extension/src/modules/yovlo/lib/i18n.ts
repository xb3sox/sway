import { RtlLocales } from "@workspace/i18n";

import type { ParseKeys } from "@workspace/i18n";

/** YOVLO's strings live in the shared `extension` namespace of @workspace/i18n. */
export const NAMESPACE = "extension";

export type TranslationKey = ParseKeys<typeof NAMESPACE>;

/** Locales YOVLO drafts and reads in. */
export type Locale = "en" | "ar" | "es";

/** A name that is never translated. */
export const BRAND = "YOVLO";

export const isRtl = (locale: string) => RtlLocales.has(locale);

/** Any i18n language → a YOVLO locale (Arabic, Spanish, else English). */
export const toLocale = (language?: string): Locale =>
  language?.startsWith("ar") ? "ar" : language?.startsWith("es") ? "es" : "en";
