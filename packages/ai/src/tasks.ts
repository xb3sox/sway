import * as z from "zod";

/**
 * Every AI task declares a strict Zod output schema. Model output that fails
 * validation never reaches the client — SWAY falls back to the heuristic
 * engine instead of presenting unvalidated text.
 */

const languageSchema = z.enum(["en", "ar"]);

export const analyzeProfileInput = z.object({
  displayName: z.string().min(1),
  bio: z.string().default(""),
  prompts: z
    .array(z.object({ question: z.string(), answer: z.string() }))
    .default([]),
  photoCount: z.number().int().min(0).max(20).default(0),
  languages: z.array(languageSchema).default(["en"]),
});

export const analyzeProfileOutput = z.object({
  score: z.number().min(0).max(100),
  summary: z.string().min(1),
  strengths: z.array(z.string().min(1)).max(6).default([]),
  improvements: z
    .array(z.object({ title: z.string().min(1), detail: z.string().min(1) }))
    .max(6)
    .default([]),
});

export const improveBioInput = analyzeProfileInput;

export const improveBioOutput = z.object({
  variants: z
    .array(z.object({ text: z.string().min(1), language: languageSchema }))
    .min(1)
    .max(4),
  tips: z.array(z.string().min(1)).max(5).default([]),
});

export const conversationMessageSchema = z.object({
  role: z.enum(["them", "me"]),
  content: z.string().min(1),
  language: languageSchema.default("en"),
});

const defaultVoice = {
  tone: "warm",
  formality: "casual",
  humor: "light",
  emojiUse: "occasional",
};

export const voiceSchema = z.object({
  tone: z.string().default("warm"),
  formality: z.string().default("casual"),
  humor: z.string().default("light"),
  emojiUse: z.string().default("occasional"),
});

export const replySuggestionsInput = z.object({
  matchName: z.string().min(1),
  matchProfile: z.string().default(""),
  sharedInterests: z.array(z.string()).default([]),
  messages: z.array(conversationMessageSchema).min(1).max(50),
  language: languageSchema.default("en"),
  voice: voiceSchema.default(defaultVoice),
  /** The user's own past messages — the voice-learning loop's evidence. */
  samples: z.array(z.string().max(500)).max(10).default([]),
});

export const replySuggestionsOutput = z.object({
  suggestions: z
    .array(z.object({ text: z.string().min(1), language: languageSchema }))
    .min(1)
    .max(3),
  reasoning: z.string().min(1),
});

export const openerInput = replySuggestionsInput.omit({ messages: true });

export const invitationInput = z.object({
  matchName: z.string().min(1),
  sharedInterests: z.array(z.string()).default([]),
  conversationGist: z.string().default(""),
  language: languageSchema.default("en"),
  voice: voiceSchema.default(defaultVoice),
});

export const invitationOutput = z.object({
  drafts: z
    .array(z.object({ text: z.string().min(1), language: languageSchema }))
    .min(1)
    .max(3),
  activityIdeas: z.array(z.string().min(1)).max(4).default([]),
});

export const askOutSignalInput = z.object({
  matchName: z.string().min(1),
  messages: z.array(conversationMessageSchema).min(0).max(200),
});

export const askOutSignalOutput = z.object({
  readiness: z.enum(["low", "medium", "high"]),
  reasons: z.array(z.string().min(1)).max(5).default([]),
  suggestedInvitation: z.string().min(1),
});

export const compatibilityInput = z.object({
  matchName: z.string().min(1),
  matchBio: z.string().default(""),
  matchInterests: z.array(z.string()).default([]),
  userBio: z.string().default(""),
  userInterests: z.array(z.string()).default([]),
});

export const compatibilityOutput = z.object({
  score: z.number().min(0).max(100),
  sharedInterests: z.array(z.string()).max(10).default([]),
  reasons: z.array(z.string().min(1)).max(5).default([]),
});

export const summarizeConversationInput = z.object({
  matchName: z.string().min(1),
  messages: z.array(conversationMessageSchema).min(1).max(200),
  previousSummary: z.string().optional(),
});

export const summarizeConversationOutput = z.object({
  summary: z.string().min(1),
  openThreads: z.array(z.string().min(1)).max(6).default([]),
  tone: z.string().min(1).default("friendly"),
});

export const nextBestActionInput = z.object({
  matchName: z.string().min(1),
  sharedInterests: z.array(z.string()).default([]),
  messages: z.array(conversationMessageSchema).min(0).max(200),
  lastMessageAgeHours: z.number().min(0).default(0),
  lastMessageFromThem: z.boolean().default(false),
  hasProfile: z.boolean().default(false),
  hasDatePlan: z.boolean().default(false),
  language: languageSchema.default("en"),
});

export const nextBestActionOutput = z.object({
  type: z.enum([
    "ask_out",
    "reply_now",
    "follow_up",
    "improve_profile",
    "match_insight",
    "plan_date",
    "wait",
  ]),
  action: z.string().min(1),
  why: z.string().min(1),
  draft: z.string().optional(),
  draftLanguage: languageSchema.optional(),
});

/** Task registry: name → input/output schemas. Used by runTask. */
export const tasks = {
  "analyze-profile": {
    input: analyzeProfileInput,
    output: analyzeProfileOutput,
  },
  "improve-bio": { input: improveBioInput, output: improveBioOutput },
  "reply-suggestions": {
    input: replySuggestionsInput,
    output: replySuggestionsOutput,
  },
  opener: { input: openerInput, output: replySuggestionsOutput },
  invitation: { input: invitationInput, output: invitationOutput },
  "ask-out-signal": { input: askOutSignalInput, output: askOutSignalOutput },
  compatibility: { input: compatibilityInput, output: compatibilityOutput },
  "summarize-conversation": {
    input: summarizeConversationInput,
    output: summarizeConversationOutput,
  },
  "next-best-action": {
    input: nextBestActionInput,
    output: nextBestActionOutput,
  },
} as const;

export type TaskName = keyof typeof tasks;
/** Input type uses z.input so schema defaults (voice, language…) are optional for callers. */
export type TaskInput<T extends TaskName> = z.input<(typeof tasks)[T]["input"]>;
export type TaskOutput<T extends TaskName> = z.infer<
  (typeof tasks)[T]["output"]
>;
