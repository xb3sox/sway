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

  const formatter = new Intl.NumberFormat(lang, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  formatters.set(key, formatter);
  return formatter;
};

export const formatPrice = (
  price: { amount: number; currency?: string },
  lang?: string,
) => getFormatter(lang, price.currency).format(price.amount / 100);
