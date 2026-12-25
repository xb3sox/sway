import { intlLocale } from "@workspace/shared/utils";

/** Home page content map. Its samples are fictional people and chats. */
export const faqQuestions = [
  "isYovloADatingApp",
  "willItMessageForMe",
  "whereDoesDataGo",
  "whichAi",
  "doesItWorkInArabic",
  "isItAllowedOnTinder",
] as const;

/** The AI answer names YOVLO Cloud only while Plus can be bought. */
export const getFaqAnswer = (
  key: (typeof faqQuestions)[number],
  isPlusOnSale: boolean,
) =>
  key === "whichAi" && !isPlusOnSale
    ? (`faq.question.${key}.answerFree` as const)
    : (`faq.question.${key}.answer` as const);

export const steps = ["write", "draft", "send", "agree"] as const;
export const staysItems = ["chats", "style", "keys", "places"] as const;
/** What leaves only after a switch in Settings; both are off by default. */
export const switchedOnItems = ["sync", "stats"] as const;
export const leavesItems = ["draft", ...switchedOnItems] as const;
export const datePlanPoints = ["when", "where", "invite"] as const;

/** The sample date: a Saturday at 7 PM, and the options around it. */
const SAMPLE_DATE = Date.UTC(2026, 11, 26, 19);
const DAY = 24 * 60 * 60 * 1000;
/** Days from the sample date. */
export const sampleDays = [-1, 0, 1, 2] as const;
/** Hours from the sample date: the panel offers 1, 4, 7 and 9 PM. */
export const sampleTimes = [-6, -3, 0, 2] as const;

export const sampleDate = (
  locale: string,
  options: Intl.DateTimeFormatOptions,
  days = 0,
) =>
  new Intl.DateTimeFormat(intlLocale(locale), {
    ...options,
    timeZone: "UTC",
  }).format(SAMPLE_DATE + days * DAY);
