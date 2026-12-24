import { config, isLocale } from "@workspace/i18n/config";

/** A leading one of these makes a spreadsheet run the cell as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

const cell = (value: string) => {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
};

export const toWaitlistCsv = (
  entries: readonly WaitlistExportEntry[],
  siteUrl: string,
): string =>
  [
    "email,language,joined,unsubscribe_url",
    ...entries.map(({ email, locale, createdAt, unsubscribeToken }) => {
      const language = isLocale(locale) ? locale : config.defaultLocale;
      const link = `${siteUrl}/${language}/waitlist/unsubscribe?token=${unsubscribeToken}`;
      return [email, locale ?? "", createdAt.toISOString(), link]
        .map(cell)
        .join(",");
    }),
    "",
  ].join("\r\n");

interface WaitlistExportEntry {
  readonly email: string;
  readonly locale: string | null;
  readonly createdAt: Date;
  readonly unsubscribeToken: string;
}
