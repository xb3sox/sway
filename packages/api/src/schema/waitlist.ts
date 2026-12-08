import * as z from "zod";

export const waitlistSchema = z.object({
  email: z.email().max(254),
});

export type WaitlistInput = z.infer<typeof waitlistSchema>;
