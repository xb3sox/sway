import { ar, en, es } from "zod/locales";

import { isLocale } from "./config";

import type { Locale } from "./types";

// Named imports, not `z.locales[locale]`: indexing the namespace keeps every
// zod locale (60+) in the bundle. Kept out of the `utils` barrel so client
// code loads it (and zod) only on demand.
const validationLocales = { en, ar, es } satisfies Record<Locale, typeof en>;

export const getValidationLocale = (locale?: string) =>
  isLocale(locale) ? validationLocales[locale] : validationLocales.en;
