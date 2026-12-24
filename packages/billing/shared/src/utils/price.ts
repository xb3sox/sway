import { intlLocale } from "@workspace/shared/utils";

// Building an Intl.NumberFormat is slow (tens of ms on a phone); the pricing
// page formats many prices in the same language and currency.
const formatters = new Map<string, Intl.NumberFormat>();

const getFormatter = (
  lang: string | undefined,
  currency: string | undefined,
) => {
  const key = `${lang ?? ""}|${currency ?? ""}`;
  const cached = formatters.get(key);
  if (cached) return cached;

  const formatter = new Intl.NumberFormat(lang && intlLocale(lang), {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  formatters.set(key, formatter);
  return formatter;
};

/** Unicode marks around text that must keep its own direction. */
const ISOLATE = { start: "\u2068", end: "\u2069" };

export const formatPrice = (
  price: { amount: number; currency?: string },
  lang?: string,
) => {
  const formatter = getFormatter(lang, price.currency);
  const value = price.amount / 100;
  if (!lang?.startsWith("ar")) return formatter.format(value);

  // "US$" mixes letters and a sign. Loose in right-to-left text it was drawn
  // as "$US 9.99"; kept together it reads "US$ 9.99", number first.
  return formatter
    .formatToParts(value)
    .map((part) =>
      part.type === "currency"
        ? `${ISOLATE.start}${part.value}${ISOLATE.end}`
        : part.value,
    )
    .join("");
};
