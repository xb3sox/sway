/**
 * Countries (ISO 3166-1 alpha-2) that get the regional YOVLO Plus price
 * ($4.99/month, $29.99/year). The one source: DECISIONS.md "YOVLO Plus
 * pricing" lists the same codes and why.
 */
export const REGIONAL_PRICE_COUNTRIES: ReadonlySet<string> = new Set([
  // Latin America
  "AR",
  "BO",
  "BR",
  "CO",
  "DO",
  "EC",
  "GT",
  "MX",
  "PE",
  "PY",
  // Middle East and North Africa
  "DZ",
  "EG",
  "IQ",
  "JO",
  "LB",
  "MA",
  "TN",
  // Europe and Central Asia
  "AL",
  "AM",
  "BA",
  "GE",
  "KZ",
  "MD",
  "MK",
  "RS",
  "TR",
  "UA",
  // Asia
  "BD",
  "ID",
  "IN",
  "LK",
  "MY",
  "NP",
  "PH",
  "PK",
  "TH",
  "VN",
  // Sub-Saharan Africa
  "GH",
  "KE",
  "NG",
  "ZA",
]);

/** Whether a visitor's country (any case; unknown → no) gets the regional price. */
export const isRegionalCountry = (country: string | null | undefined) =>
  !!country && REGIONAL_PRICE_COUNTRIES.has(country.trim().toUpperCase());
