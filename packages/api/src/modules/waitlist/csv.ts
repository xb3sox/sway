/** A leading one of these makes a spreadsheet run the cell as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

const cell = (value: string) => {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
};

export const toWaitlistCsv = (
  entries: readonly WaitlistExportEntry[],
): string =>
  [
    "email,language,joined",
    ...entries.map(({ email, locale, createdAt }) =>
      [email, locale ?? "", createdAt.toISOString()].map(cell).join(","),
    ),
    "",
  ].join("\r\n");

interface WaitlistExportEntry {
  readonly email: string;
  readonly locale: string | null;
  readonly createdAt: Date;
}
