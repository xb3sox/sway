import * as z from "zod";

/** Mirrors the extension's background proxy limits. */
export const YOVLO_MAX_SYSTEM = 8_000;
export const YOVLO_MAX_PROMPT = 24_000;

export const yovloDraftSchema = z.object({
  system: z.string().min(1).max(YOVLO_MAX_SYSTEM),
  prompt: z.string().min(1).max(YOVLO_MAX_PROMPT),
  temperature: z.number().min(0).max(2).optional(),
});

export type YovloDraftInput = z.infer<typeof yovloDraftSchema>;

/** Caps mirror the extension (activity log keeps 300 entries). */
export const YOVLO_MAX_ACTIVITY = 300;
export const YOVLO_MAX_DATES = 200;

const yovloGoalSchema = z.object({
  targetDates: z.number().int().min(0).max(100),
  datesDone: z.number().int().min(0).max(1000),
  deadline: z.string().max(40),
  createdAt: z.number(),
});

const yovloDateSchema = z.object({
  stage: z.enum(["proposed", "confirmed"]),
  at: z.number(),
  when: z.string().max(80).optional(),
});

const yovloActivitySchema = z.object({
  kind: z.enum(["like", "pass", "sent", "followUp", "invite", "date"]),
  at: z.number(),
  via: z.enum(["panel", "auto"]).optional(),
});

/** The account a request is meant for. Older extensions don't send it. */
const syncAccount = { userId: z.string().optional() };

/** What the extension uploads: no names, no chats (strict rejects extras). */
export const yovloSyncSchema = z.strictObject({
  goal: yovloGoalSchema.strict().nullable(),
  dates: z.array(yovloDateSchema.strict()).max(YOVLO_MAX_DATES),
  activity: z.array(yovloActivitySchema.strict()).max(YOVLO_MAX_ACTIVITY),
  ...syncAccount,
});

export const yovloUnsyncSchema = z.strictObject(syncAccount);

/** The part that is stored. */
export type YovloSyncInput = Omit<z.infer<typeof yovloSyncSchema>, "userId">;
