import { getI18n, RtlLocales } from "@workspace/i18n";

import type { ParseKeys } from "@workspace/i18n";

/** SWAY's strings live in the shared `extension` namespace of @workspace/i18n. */
export const NAMESPACE = "extension";

export type TranslationKey = ParseKeys<typeof NAMESPACE>;

export type Translate = (
  key: TranslationKey,
  vars?: Record<string, string | number>,
) => string;

/** Locales SWAY drafts and reads in. */
export type Locale = "en" | "ar";

/** Names that are never translated. */
export const BRAND = "YOVLO";
export const PLATFORM = "Tinder";

export const isRtl = (locale: string) => RtlLocales.has(locale);

/** Any i18n language → a SWAY locale (Arabic, else English). */
export const toLocale = (language?: string): Locale =>
  language?.startsWith("ar") ? "ar" : "en";

/** Translator for non-React contexts (content script, background). */
export const translatorFor = async (locale: Locale): Promise<Translate> => {
  const i18n = await getI18n({ locale, ns: NAMESPACE });
  const t = i18n.getFixedT(locale, NAMESPACE);
  return (key, vars) => t(key, vars ?? {});
};
