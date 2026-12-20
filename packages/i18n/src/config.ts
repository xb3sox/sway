import { logger } from "@workspace/shared/logger";

import { Locale } from "./types";

import type { InitOptions, Namespace } from "i18next";

export const isLocale = (value: unknown): value is Locale =>
  Object.values(Locale).some((locale) => locale === value);

/**
 * `NEXT_PUBLIC_DEFAULT_LOCALE` read directly, not through `./env` (envin +
 * zod), which would put zod in every client bundle. `env.ts` still validates
 * it where an app's env config extends the i18n preset.
 */
// eslint-disable-next-line no-restricted-properties, turbo/no-undeclared-env-vars
const defaultLocaleEnv = process.env.NEXT_PUBLIC_DEFAULT_LOCALE;
const defaultLocale = isLocale(defaultLocaleEnv) ? defaultLocaleEnv : Locale.EN;

export const config = {
  locales: ["en", "ar", "es"],
  defaultLocale,
  namespaces: [
    "common",
    "admin",
    "organization",
    "dashboard",
    "auth",
    "billing",
    "marketing",
    "extension",
    "email",
  ],
  cookie: "locale",
} as const;

export const getInitOptions = ({
  locale,
  defaultLocale,
  ns,
}: {
  locale?: string;
  defaultLocale?: string;
  ns?: Namespace;
}): InitOptions => ({
  supportedLngs: config.locales,
  fallbackLng: defaultLocale ?? config.defaultLocale,
  lng: locale,
  defaultNS: config.namespaces,
  fallbackNS: config.namespaces,
  ns: ns ?? config.namespaces,
  preload: false,
  interpolation: {
    escapeValue: false,
  },
  missingInterpolationHandler: (text, value, options) => {
    logger.debug(
      `Missing interpolation value for key: ${text}`,
      value,
      options,
    );
  },
});
