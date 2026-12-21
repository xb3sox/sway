import * as z from "zod";

export const MAX_FEEDBACK_LENGTH = 1000;

/** Why someone removed YOVLO; every field is optional. */
export const uninstallReasons = [
  "notUseful",
  "notWorking",
  "privacy",
  "foundSomeone",
  "other",
] as const;

export const feedbackSchema = z
  .object({
    reason: z.enum(uninstallReasons).optional(),
    message: z.string().trim().max(MAX_FEEDBACK_LENGTH).optional(),
  })
  .refine((data) => data.reason ?? data.message, { message: "empty" });

export type FeedbackPayload = z.infer<typeof feedbackSchema>;
