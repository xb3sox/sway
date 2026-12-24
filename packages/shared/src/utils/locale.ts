/**
 * The tag to give `Intl` and `toLocale…String` for a site language. Arabic
 * always prints Western digits (0-9): texts, prices, times and dates match,
 * and an older browser cannot pick the other set. Rule: docs/BRAND.md, Voice.
 */
export const intlLocale = (locale: string) =>
  /^ar\b/.test(locale) ? "ar-u-nu-latn" : locale;
