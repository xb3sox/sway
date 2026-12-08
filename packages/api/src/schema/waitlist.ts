import * as z from "zod";

/** Stored lowercased and trimmed, so one address is one row. */
export const joinWaitlistSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
});

export type JoinWaitlistInput = z.infer<typeof joinWaitlistSchema>;
