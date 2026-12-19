import { isLocaleSupported } from "@workspace/i18n";

/** A supported locale from the URL, else the given fallback. */
export const resolveLocale = (
  requested: string | undefined,
  fallback: string,
) => (requested && isLocaleSupported(requested) ? requested : fallback);

export const PATHNAME_HEADER = "x-pathname";

/** The locale from a URL pathname's first segment. */
export const localeFromPathname = (
  pathname: string | null | undefined,
  fallback: string,
) => resolveLocale(pathname?.split("/")[1], fallback);
