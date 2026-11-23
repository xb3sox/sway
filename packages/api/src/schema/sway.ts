import * as z from "zod";

/** Mirrors the extension's background proxy limits. */
export const SWAY_MAX_SYSTEM = 8_000;
export const SWAY_MAX_PROMPT = 24_000;

export const swayDraftSchema = z.object({
  system: z.string().min(1).max(SWAY_MAX_SYSTEM),
  prompt: z.string().min(1).max(SWAY_MAX_PROMPT),
  temperature: z.number().min(0).max(2).optional(),
});

export type SwayDraftInput = z.infer<typeof swayDraftSchema>;

/** Caps mirror the extension (activity log keeps 300 entries). */
export const SWAY_MAX_ACTIVITY = 300;
export const SWAY_MAX_DATES = 200;

const swayGoalSchema = z.object({
  targetDates: z.number().int().min(0).max(100),
  datesDone: z.number().int().min(0).max(1000),
  deadline: z.string().max(40),
  createdAt: z.number(),
});

const swayDateSchema = z.object({
  stage: z.enum(["proposed", "confirmed"]),
  at: z.number(),
  when: z.string().max(80).optional(),
  place: z.string().max(120).optional(),
});

const swayActivitySchema = z.object({
  kind: z.enum(["like", "pass", "sent", "followUp", "invite", "date"]),
  at: z.number(),
  via: z.enum(["panel", "auto"]).optional(),
});

/** What the extension uploads: no names, no chats (strict rejects extras). */
export const swaySyncSchema = z.strictObject({
  goal: swayGoalSchema.strict().nullable(),
  dates: z.array(swayDateSchema.strict()).max(SWAY_MAX_DATES),
  activity: z.array(swayActivitySchema.strict()).max(SWAY_MAX_ACTIVITY),
});

export type SwaySyncInput = z.infer<typeof swaySyncSchema>;
