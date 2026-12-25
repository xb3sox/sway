/** Set by Vercel's edge from the visitor's IP (a visitor can't send their own); absent elsewhere. */
export const COUNTRY_HEADER = "x-vercel-ip-country";

/** Where automatic actions are not offered for now (apps/extension/PRD.md, Region). */
const COPILOT_ONLY: ReadonlySet<string> = new Set(
  [
    "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE",
    // Parts of the EU with a code of their own
    "AX GF GP MF MQ RE YT",
    // EEA
    "IS LI NO",
    // UK, with Gibraltar, Guernsey, Jersey and the Isle of Man to be safe
    "GB GG GI IM JE",
    // Codes that name no country
    "AP EU UK XX ZZ",
  ].flatMap((codes) => codes.split(" ")),
);

/** Only a known country outside the EU, EEA and UK; anything unclear is inside. */
export const allowsAutomation = (country: string | null | undefined) => {
  const code = country?.trim().toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(code) && !COPILOT_ONLY.has(code);
};
