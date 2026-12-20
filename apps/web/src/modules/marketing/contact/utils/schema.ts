import * as z from "zod";

export const MAX_NAME_LENGTH = 100;
export const MAX_MESSAGE_LENGTH = 4000;

/** Support topics; each has a reply-time target in `docs/support.md`. */
export const CONTACT_TOPICS = [
  "restricted",
  "ai",
  "billing",
  "abuse",
  "other",
] as const;

export const contactFormSchema = z.object({
  topic: z.enum(CONTACT_TOPICS),
  name: z.string().trim().min(2).max(MAX_NAME_LENGTH),
  email: z.email().max(254),
  message: z.string().trim().min(10).max(MAX_MESSAGE_LENGTH),
});

export type ContactFormPayload = z.infer<typeof contactFormSchema>;
