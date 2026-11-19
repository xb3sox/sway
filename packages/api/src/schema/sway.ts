import * as z from "zod";

/** Request/response contracts for /api/sway — shared with the web client. */

export const onboardingRequestSchema = z.object({
  datingGoal: z.enum(["long_term", "casual", "exploring", "marriage"]),
  seeking: z.enum(["women", "men", "everyone"]),
  languages: z.array(z.enum(["en", "ar"])).min(1),
  ageMin: z.number().int().min(18).max(99).optional(),
  ageMax: z.number().int().min(18).max(99).optional(),
  boundaries: z
    .array(
      z.object({
        category: z.string().min(1).max(40),
        rule: z.string().min(1).max(300),
      }),
    )
    .max(20)
    .default([]),
  automationMode: z.enum(["ask", "auto", "off"]).default("ask"),
  voice: z
    .object({
      tone: z.string().default("warm"),
      formality: z.string().default("casual"),
      humor: z.string().default("light"),
      emojiUse: z.string().default("occasional"),
    })
    .optional(),
});

export const preferencesUpdateSchema = z.object({
  datingGoal: z
    .enum(["long_term", "casual", "exploring", "marriage"])
    .optional(),
  seeking: z.enum(["women", "men", "everyone"]).optional(),
  ageMin: z.number().int().min(18).max(99).optional(),
  ageMax: z.number().int().min(18).max(99).optional(),
  languages: z.array(z.enum(["en", "ar"])).optional(),
  notes: z.string().max(2000).optional(),
});

export const voiceUpdateSchema = z.object({
  tone: z.string().max(40).optional(),
  formality: z.string().max(40).optional(),
  humor: z.string().max(40).optional(),
  emojiUse: z.string().max(40).optional(),
  sampleSnippets: z.array(z.string().max(500)).max(10).optional(),
  languages: z.array(z.enum(["en", "ar"])).optional(),
});

export const boundaryCreateSchema = z.object({
  category: z.string().min(1).max(40),
  rule: z.string().min(1).max(300),
});

export const profileUpsertSchema = z.object({
  platform: z.enum(["tinder", "bumble", "hinge", "other"]).default("other"),
  displayName: z.string().min(1).max(80),
  age: z.number().int().min(18).max(99).optional(),
  bio: z.string().max(2000).default(""),
  prompts: z
    .array(
      z.object({ question: z.string().max(200), answer: z.string().max(500) }),
    )
    .max(10)
    .default([]),
  photos: z
    .array(z.object({ url: z.url(), note: z.string().max(200).optional() }))
    .max(10)
    .default([]),
  languages: z.array(z.enum(["en", "ar"])).default(["en"]),
  status: z.enum(["draft", "published"]).default("draft"),
});

export const matchImportSchema = z.object({
  displayName: z.string().min(1).max(80),
  platform: z.enum(["tinder", "bumble", "hinge", "other"]).default("other"),
  age: z.number().int().min(18).max(99).optional(),
  bio: z.string().max(2000).default(""),
  prompts: z
    .array(
      z.object({ question: z.string().max(200), answer: z.string().max(500) }),
    )
    .max(10)
    .default([]),
  photos: z
    .array(z.object({ url: z.url(), note: z.string().max(200).optional() }))
    .max(10)
    .default([]),
  interests: z.array(z.string().max(40)).max(15).default([]),
  userInterests: z.array(z.string().max(40)).max(15).default([]),
  status: z.enum(["saved", "skipped"]).default("saved"),
});

export const matchStatusUpdateSchema = z.object({
  status: z.enum(["saved", "skipped", "archived", "dating"]),
});

export const messageAddSchema = z.object({
  role: z.enum(["them", "me"]),
  content: z.string().min(1).max(4000),
  sentAt: z.string().datetime().optional(),
});

export const suggestRequestSchema = z.object({
  kind: z.enum(["reply", "opener"]),
  language: z.enum(["en", "ar", "mixed"]).optional(),
});

export const recommendationDecisionSchema = z.object({
  decision: z.enum(["approved", "edited", "skipped", "snoozed"]),
  editedDraft: z.string().max(1000).optional(),
  snoozeHours: z.number().int().min(1).max(72).default(24),
});

export const datePlanCreateSchema = z.object({
  matchId: z.string().min(1),
  activity: z.string().min(1).max(120),
  invitationDraft: z.string().max(1000).optional(),
  plannedFor: z.string().datetime().optional(),
  location: z.string().max(200).optional(),
  notes: z.string().max(1000).optional(),
});

export const datePlanUpdateSchema = z.object({
  status: z
    .enum(["proposed", "accepted", "confirmed", "cancelled", "completed"])
    .optional(),
  plannedFor: z.string().datetime().optional(),
  location: z.string().max(200).optional(),
  notes: z.string().max(1000).optional(),
});

export const memoryCreateSchema = z.object({
  matchId: z.string().min(1),
  kind: z.enum(["fact", "preference", "flag", "outcome"]).default("fact"),
  content: z.string().min(1).max(500),
  pinned: z.boolean().default(false),
});

export const memoryUpdateSchema = z.object({
  content: z.string().min(1).max(500).optional(),
  kind: z.enum(["fact", "preference", "flag", "outcome"]).optional(),
  pinned: z.boolean().optional(),
});

export const automationUpdateSchema = z.object({
  mode: z.enum(["ask", "auto", "off"]).optional(),
  dailyLimit: z.number().int().min(1).max(100).optional(),
  paused: z.boolean().optional(),
  pausedUntil: z.string().datetime().optional(),
});

export const automationPermissionUpdateSchema = z.object({
  actionKey: z.string().min(1).max(60),
  platform: z.string().max(30).optional(),
  allowed: z.boolean(),
});

export const automationRuleCreateSchema = z.object({
  /** What starts the rule, e.g. "match_muted_48h" — a workflow-engine trigger id. */
  trigger: z.string().min(1).max(60),
  /** Structured guard data (e.g. {"platform":"hinge","maxPerDay":2}). */
  conditions: z.record(z.string(), z.unknown()).default({}),
  actionKey: z.string().min(1).max(60),
  enabled: z.boolean().default(true),
});

export const automationRuleUpdateSchema = z.object({
  trigger: z.string().min(1).max(60).optional(),
  conditions: z.record(z.string(), z.unknown()).optional(),
  actionKey: z.string().min(1).max(60).optional(),
  enabled: z.boolean().optional(),
});

export const feedbackCreateSchema = z.object({
  subjectType: z.enum([
    "recommendation",
    "suggestion",
    "date_plan",
    "profile_analysis",
    "general",
  ]),
  subjectId: z.string().min(1).max(64).optional(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
  usedForLearning: z.boolean().default(true),
});

export type OnboardingRequest = z.infer<typeof onboardingRequestSchema>;
export type ProfileUpsert = z.infer<typeof profileUpsertSchema>;
export type MatchImport = z.infer<typeof matchImportSchema>;
export type SuggestRequest = z.infer<typeof suggestRequestSchema>;
export type RecommendationDecision = z.infer<
  typeof recommendationDecisionSchema
>;
export type DatePlanCreate = z.infer<typeof datePlanCreateSchema>;
export type AutomationUpdate = z.infer<typeof automationUpdateSchema>;
export type AutomationRuleCreate = z.infer<typeof automationRuleCreateSchema>;
export type FeedbackCreate = z.infer<typeof feedbackCreateSchema>;
