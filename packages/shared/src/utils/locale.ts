/**
 * The tag to give `Intl` and `toLocale…String` for a site language. Arabic
 * always prints Western digits (0-9): texts, prices, times and dates match,
 * and an older browser cannot pick the other set. Rule: docs/BRAND.md, Voice.
 */
export const intlLocale = (locale: string) =>
  /^ar\b/.test(locale) ? "ar-u-nu-latn" : locale;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const UNITS = [
  ["year", 365 * DAY],
  ["month", 30 * DAY],
  ["day", DAY],
  ["hour", HOUR],
] as const;

/** "in 3 days", "3 days ago": in the site language, with its own plurals. */
export const relativeTime = (date: Date, locale: string, now = new Date()) => {
  const away = date.getTime() - now.getTime();
  const [unit, size] = UNITS.find(([, ms]) => Math.abs(away) >= ms) ?? [
    "minute" as const,
    MINUTE,
  ];
  return new Intl.RelativeTimeFormat(intlLocale(locale)).format(
    Math.round(away / size),
    unit,
  );
};
