import * as z from "zod";

import { config } from "@workspace/i18n/config";

export const waitlistSchema = z.object({
  email: z.email().max(254),
  /** The page's language; an unknown one never costs a signup. */
  locale: z.enum(config.locales).optional().catch(undefined),
});

export const unsubscribeSchema = z.object({
  token: z.uuid(),
});

export type WaitlistInput = z.infer<typeof waitlistSchema>;
