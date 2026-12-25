import * as z from "zod";

const DEFAULT = 90;

/** All emails we send in a day (UTC). The default fits a 100-a-day plan. */
export const dailyLimitSchema = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.coerce.number().int().min(10).default(DEFAULT),
);

/** The same without env validation, where the raw variable comes through. */
export const parseDailyLimit = (value: unknown) =>
  dailyLimitSchema.catch(DEFAULT).parse(value);
