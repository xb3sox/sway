import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { generateId } from "@workspace/shared/utils";

import {
  createInsertSchema,
  createSelectSchema,
  createUpdateSchema,
} from "../lib/zod";
import { user } from "./auth";

import type * as z from "zod";

/* ---------------------------------- enums --------------------------------- */

export const platformEnum = pgEnum("sway_platform", [
  "tinder",
  "bumble",
  "hinge",
  "other",
]);

export const profileStatusEnum = pgEnum("sway_profile_status", [
  "draft",
  "published",
]);

export const datingGoalEnum = pgEnum("sway_dating_goal", [
  "long_term",
  "casual",
  "exploring",
  "marriage",
]);

export const seekingEnum = pgEnum("sway_seeking", ["women", "men", "everyone"]);

export const matchStatusEnum = pgEnum("sway_match_status", [
  "saved",
  "skipped",
  "archived",
  "dating",
]);

export const conversationStatusEnum = pgEnum("sway_conversation_status", [
  "active",
  "stale",
  "closed",
  "date_planned",
]);

export const messageRoleEnum = pgEnum("sway_message_role", ["them", "me"]);

export const messageSourceEnum = pgEnum("sway_message_source", [
  "manual",
  "import",
]);

export const memoryKindEnum = pgEnum("sway_memory_kind", [
  "fact",
  "preference",
  "flag",
  "outcome",
]);

export const memorySourceEnum = pgEnum("sway_memory_source", ["user", "ai"]);

export const recommendationTypeEnum = pgEnum("sway_recommendation_type", [
  "ask_out",
  "reply_now",
  "follow_up",
  "improve_profile",
  "match_insight",
  "wait",
  "plan_date",
]);

export const recommendationStatusEnum = pgEnum("sway_recommendation_status", [
  "pending",
  "approved",
  "edited",
  "skipped",
  "snoozed",
  "done",
]);

export const automationModeEnum = pgEnum("sway_automation_mode", [
  "ask",
  "auto",
  "off",
]);

export const actionStatusEnum = pgEnum("sway_action_status", [
  "ok",
  "failed",
  "cancelled",
]);

export const dateStatusEnum = pgEnum("sway_date_status", [
  "proposed",
  "accepted",
  "confirmed",
  "cancelled",
  "completed",
]);

export const telegramLinkStatusEnum = pgEnum("sway_telegram_link_status", [
  "pending",
  "linked",
]);

/* --------------------------------- profile -------------------------------- */

export const datingProfiles = pgTable(
  "sway_dating_profiles",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    platform: platformEnum().notNull().default("other"),
    displayName: text("display_name").notNull(),
    age: integer(),
    bio: text(),
    prompts: jsonb("prompts")
      .$type<Array<{ question: string; answer: string }>>()
      .default([]),
    photos: jsonb("photos")
      .$type<Array<{ url: string; note?: string }>>()
      .default([]),
    languages: text("languages").array().default([]),
    status: profileStatusEnum().notNull().default("draft"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  // One profile per user — the PUT /profile upsert relies on this to be
  // race-safe (concurrent first-saves conflict instead of duplicating).
  (t) => [unique("sway_dating_profiles_user_unique").on(t.userId)],
);

export const userPreferences = pgTable("sway_user_preferences", {
  id: text().primaryKey().$defaultFn(generateId),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  datingGoal: datingGoalEnum("dating_goal").notNull().default("exploring"),
  seeking: seekingEnum().notNull().default("everyone"),
  ageMin: integer("age_min"),
  ageMax: integer("age_max"),
  languages: text("languages").array().default(["en"]),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .$onUpdate(() => new Date()),
});

export const userBoundaries = pgTable(
  "sway_user_boundaries",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    category: text().notNull(),
    rule: text().notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("sway_user_boundaries_userId_idx").on(t.userId)],
);

export const userVoiceProfiles = pgTable("sway_user_voice_profiles", {
  id: text().primaryKey().$defaultFn(generateId),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  tone: text().notNull().default("warm"),
  formality: text().notNull().default("casual"),
  humor: text().notNull().default("light"),
  emojiUse: text("emoji_use").notNull().default("occasional"),
  sampleSnippets: jsonb("sample_snippets").$type<string[]>().default([]),
  languages: text("languages").array().default(["en"]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .$onUpdate(() => new Date()),
});

/* --------------------------------- matches -------------------------------- */

export const matches = pgTable(
  "sway_matches",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    platform: platformEnum().notNull().default("other"),
    age: integer(),
    bio: text(),
    prompts: jsonb("prompts")
      .$type<Array<{ question: string; answer: string }>>()
      .default([]),
    photos: jsonb("photos")
      .$type<Array<{ url: string; note?: string }>>()
      .default([]),
    interests: jsonb("interests").$type<string[]>().default([]),
    sharedInterests: jsonb("shared_interests").$type<string[]>().default([]),
    compatibility: jsonb("compatibility").$type<{
      score?: number;
      reasons?: string[];
    }>(),
    status: matchStatusEnum().notNull().default("saved"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("sway_matches_userId_idx").on(t.userId),
    index("sway_matches_status_idx").on(t.status),
  ],
);

export const conversations = pgTable(
  "sway_conversations",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    platform: platformEnum().notNull().default("other"),
    status: conversationStatusEnum().notNull().default("active"),
    summary: text("summary"),
    summaryUpdatedAt: timestamp("summary_updated_at"),
    lastMessageAt: timestamp("last_message_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("sway_conversations_userId_idx").on(t.userId),
    unique("sway_conversations_user_match_unique").on(t.userId, t.matchId),
  ],
);

export const messages = pgTable(
  "sway_messages",
  {
    id: text().primaryKey().$defaultFn(generateId),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: messageRoleEnum().notNull(),
    content: text().notNull(),
    language: text().notNull().default("en"),
    sentAt: timestamp("sent_at").notNull().defaultNow(),
    source: messageSourceEnum().notNull().default("manual"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("sway_messages_conversationId_idx").on(t.conversationId),
    index("sway_messages_sentAt_idx").on(t.sentAt),
  ],
);

export const matchMemories = pgTable(
  "sway_match_memories",
  {
    id: text().primaryKey().$defaultFn(generateId),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: memoryKindEnum().notNull().default("fact"),
    content: text().notNull(),
    pinned: boolean("pinned").notNull().default(false),
    source: memorySourceEnum().notNull().default("user"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("sway_match_memories_matchId_idx").on(t.matchId),
    index("sway_match_memories_userId_idx").on(t.userId),
  ],
);

/* ----------------------------- recommendations ---------------------------- */

export const aiRecommendations = pgTable(
  "sway_ai_recommendations",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    matchId: text("match_id").references(() => matches.id, {
      onDelete: "cascade",
    }),
    type: recommendationTypeEnum().notNull(),
    action: text().notNull(),
    why: text().notNull(),
    draft: jsonb("draft").$type<{
      text?: string;
      language?: string;
      alternatives?: string[];
    }>(),
    status: recommendationStatusEnum().notNull().default("pending"),
    snoozedUntil: timestamp("snoozed_until"),
    engine: text().notNull().default("heuristic"),
    model: text("model"),
    expiresAt: timestamp("expires_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("sway_ai_recommendations_userId_idx").on(t.userId),
    index("sway_ai_recommendations_status_idx").on(t.status),
  ],
);

/* -------------------------------- automation ------------------------------ */

export const automationSettings = pgTable("sway_automation_settings", {
  id: text().primaryKey().$defaultFn(generateId),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  mode: automationModeEnum().notNull().default("ask"),
  dailyLimit: integer("daily_limit").notNull().default(20),
  paused: boolean("paused").notNull().default(false),
  pausedUntil: timestamp("paused_until"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .$onUpdate(() => new Date()),
});

export const automationPermissions = pgTable(
  "sway_automation_permissions",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    actionKey: text("action_key").notNull(),
    // "any" for global grants; NULL would break the unique conflict target.
    platform: text("platform").notNull().default("any"),
    allowed: boolean("allowed").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    unique("sway_automation_permissions_unique").on(
      t.userId,
      t.actionKey,
      t.platform,
    ),
  ],
);

export const automationRules = pgTable(
  "sway_automation_rules",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    trigger: text().notNull(),
    conditions: jsonb("conditions")
      .$type<Record<string, unknown>>()
      .default({}),
    actionKey: text("action_key").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("sway_automation_rules_userId_idx").on(t.userId)],
);

export const actionLogs = pgTable(
  "sway_action_logs",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    recommendationId: text("recommendation_id").references(
      () => aiRecommendations.id,
      { onDelete: "set null" },
    ),
    actionKey: text("action_key").notNull(),
    status: actionStatusEnum().notNull(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    detail: text("detail"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("sway_action_logs_userId_idx").on(t.userId)],
);

/* ---------------------------------- dates --------------------------------- */

export const datePlans = pgTable(
  "sway_date_plans",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    activity: text().notNull(),
    invitationDraft: text("invitation_draft"),
    status: dateStatusEnum().notNull().default("proposed"),
    proposedAt: timestamp("proposed_at").notNull().defaultNow(),
    plannedFor: timestamp("planned_for"),
    location: text("location"),
    notes: text("notes"),
    remindedAt: timestamp("reminded_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("sway_date_plans_userId_idx").on(t.userId),
    index("sway_date_plans_status_idx").on(t.status),
  ],
);

/* --------------------------------- feedback ------------------------------- */

export const feedback = pgTable(
  "sway_feedback",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    subjectType: text("subject_type").notNull(),
    subjectId: text("subject_id"),
    rating: integer("rating").notNull(),
    comment: text("comment"),
    usedForLearning: boolean("used_for_learning").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("sway_feedback_userId_idx").on(t.userId)],
);

/* -------------------------------- ai usage -------------------------------- */

export const aiUsage = pgTable(
  "sway_ai_usage",
  {
    id: text().primaryKey().$defaultFn(generateId),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    task: text().notNull(),
    engine: text().notNull(),
    model: text("model"),
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    latencyMs: integer("latency_ms").notNull().default(0),
    ok: boolean("ok").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    // Daily usage counting always filters by user + today's window; the
    // composite below also covers plain user_id lookups (single-column index
    // was redundant and dropped in 0023).
    index("sway_ai_usage_user_created_idx").on(t.userId, t.createdAt),
    index("sway_ai_usage_task_idx").on(t.task),
  ],
);

/* -------------------------------- telegram -------------------------------- */

export const telegramLinks = pgTable("sway_telegram_links", {
  id: text().primaryKey().$defaultFn(generateId),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  chatId: text("chat_id").unique(),
  // Telegram user id that linked the chat; commands from other senders are rejected.
  telegramUserId: text("telegram_user_id"),
  username: text("username"),
  linkCode: text("link_code").notNull(),
  codeExpiresAt: timestamp("code_expires_at"),
  status: telegramLinkStatusEnum().notNull().default("pending"),
  linkedAt: timestamp("linked_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .$onUpdate(() => new Date()),
});

/* -------------------------------- relations ------------------------------- */

export const matchesRelations = relations(matches, ({ one, many }) => ({
  user: one(user, { fields: [matches.userId], references: [user.id] }),
  conversations: many(conversations),
  memories: many(matchMemories),
  datePlans: many(datePlans),
}));

export const conversationsRelations = relations(
  conversations,
  ({ one, many }) => ({
    match: one(matches, {
      fields: [conversations.matchId],
      references: [matches.id],
    }),
    messages: many(messages),
  }),
);

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));

export const matchMemoriesRelations = relations(matchMemories, ({ one }) => ({
  match: one(matches, {
    fields: [matchMemories.matchId],
    references: [matches.id],
  }),
}));

export const aiRecommendationsRelations = relations(
  aiRecommendations,
  ({ one }) => ({
    match: one(matches, {
      fields: [aiRecommendations.matchId],
      references: [matches.id],
    }),
  }),
);

export const datePlansRelations = relations(datePlans, ({ one }) => ({
  match: one(matches, {
    fields: [datePlans.matchId],
    references: [matches.id],
  }),
}));

/* ----------------------------- zod schemas -------------------------------- */

export const insertDatingProfileSchema = createInsertSchema(datingProfiles);
export const selectDatingProfileSchema = createSelectSchema(datingProfiles);
export const updateDatingProfileSchema = createUpdateSchema(datingProfiles);

export const insertUserPreferencesSchema = createInsertSchema(userPreferences);
export const selectUserPreferencesSchema = createSelectSchema(userPreferences);
export const updateUserPreferencesSchema = createUpdateSchema(userPreferences);

export const insertMatchSchema = createInsertSchema(matches);
export const selectMatchSchema = createSelectSchema(matches);
export const updateMatchSchema = createUpdateSchema(matches);

export const insertMessageSchema = createInsertSchema(messages);
export const selectMessageSchema = createSelectSchema(messages);

export const insertMatchMemorySchema = createInsertSchema(matchMemories);
export const selectMatchMemorySchema = createSelectSchema(matchMemories);
export const updateMatchMemorySchema = createUpdateSchema(matchMemories);

export const insertRecommendationSchema = createInsertSchema(aiRecommendations);
export const selectRecommendationSchema = createSelectSchema(aiRecommendations);

export const insertDatePlanSchema = createInsertSchema(datePlans);
export const selectDatePlanSchema = createSelectSchema(datePlans);
export const updateDatePlanSchema = createUpdateSchema(datePlans);

export const insertFeedbackSchema = createInsertSchema(feedback);

export type SelectDatingProfile = z.infer<typeof selectDatingProfileSchema>;
export type InsertDatingProfile = z.infer<typeof insertDatingProfileSchema>;

export type SelectUserPreferences = z.infer<typeof selectUserPreferencesSchema>;
export type InsertUserPreferences = z.infer<typeof insertUserPreferencesSchema>;

export type SelectMatch = z.infer<typeof selectMatchSchema>;
export type InsertMatch = z.infer<typeof insertMatchSchema>;

export type SelectMessage = z.infer<typeof selectMessageSchema>;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

export type SelectMatchMemory = z.infer<typeof selectMatchMemorySchema>;

export type SelectRecommendation = z.infer<typeof selectRecommendationSchema>;

export type SelectDatePlan = z.infer<typeof selectDatePlanSchema>;
export type InsertDatePlan = z.infer<typeof insertDatePlanSchema>;
export type UpdateDatePlan = z.infer<typeof updateDatePlanSchema>;
