CREATE TYPE "public"."sway_action_status" AS ENUM('ok', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."sway_automation_mode" AS ENUM('ask', 'auto', 'off');--> statement-breakpoint
CREATE TYPE "public"."sway_conversation_status" AS ENUM('active', 'stale', 'closed', 'date_planned');--> statement-breakpoint
CREATE TYPE "public"."sway_date_status" AS ENUM('proposed', 'accepted', 'confirmed', 'cancelled', 'completed');--> statement-breakpoint
CREATE TYPE "public"."sway_dating_goal" AS ENUM('long_term', 'casual', 'exploring', 'marriage');--> statement-breakpoint
CREATE TYPE "public"."sway_match_status" AS ENUM('saved', 'skipped', 'archived', 'dating');--> statement-breakpoint
CREATE TYPE "public"."sway_memory_kind" AS ENUM('fact', 'preference', 'flag', 'outcome');--> statement-breakpoint
CREATE TYPE "public"."sway_memory_source" AS ENUM('user', 'ai');--> statement-breakpoint
CREATE TYPE "public"."sway_message_role" AS ENUM('them', 'me');--> statement-breakpoint
CREATE TYPE "public"."sway_message_source" AS ENUM('manual', 'import');--> statement-breakpoint
CREATE TYPE "public"."sway_platform" AS ENUM('tinder', 'bumble', 'hinge', 'other');--> statement-breakpoint
CREATE TYPE "public"."sway_profile_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."sway_recommendation_status" AS ENUM('pending', 'approved', 'edited', 'skipped', 'snoozed', 'done');--> statement-breakpoint
CREATE TYPE "public"."sway_recommendation_type" AS ENUM('ask_out', 'reply_now', 'follow_up', 'improve_profile', 'match_insight', 'wait', 'plan_date');--> statement-breakpoint
CREATE TYPE "public"."sway_seeking" AS ENUM('women', 'men', 'everyone');--> statement-breakpoint
CREATE TYPE "public"."sway_telegram_link_status" AS ENUM('pending', 'linked');--> statement-breakpoint
CREATE TABLE "sway_action_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"recommendation_id" text,
	"action_key" text NOT NULL,
	"status" "sway_action_status" NOT NULL,
	"idempotency_key" text NOT NULL,
	"detail" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sway_action_logs_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "sway_ai_recommendations" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"match_id" text,
	"type" "sway_recommendation_type" NOT NULL,
	"action" text NOT NULL,
	"why" text NOT NULL,
	"draft" jsonb,
	"status" "sway_recommendation_status" DEFAULT 'pending' NOT NULL,
	"snoozed_until" timestamp,
	"engine" text DEFAULT 'heuristic' NOT NULL,
	"model" text,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_ai_usage" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"task" text NOT NULL,
	"engine" text NOT NULL,
	"model" text,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"latency_ms" integer DEFAULT 0 NOT NULL,
	"ok" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_automation_permissions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"action_key" text NOT NULL,
	"platform" text,
	"allowed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "sway_automation_permissions_unique" UNIQUE("user_id","action_key","platform")
);
--> statement-breakpoint
CREATE TABLE "sway_automation_rules" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"trigger" text NOT NULL,
	"conditions" jsonb DEFAULT '{}'::jsonb,
	"action_key" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_automation_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"mode" "sway_automation_mode" DEFAULT 'ask' NOT NULL,
	"daily_limit" integer DEFAULT 20 NOT NULL,
	"paused" boolean DEFAULT false NOT NULL,
	"paused_until" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "sway_automation_settings_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "sway_conversations" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"match_id" text NOT NULL,
	"platform" "sway_platform" DEFAULT 'other' NOT NULL,
	"status" "sway_conversation_status" DEFAULT 'active' NOT NULL,
	"summary" text,
	"summary_updated_at" timestamp,
	"last_message_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_date_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"match_id" text NOT NULL,
	"activity" text NOT NULL,
	"invitation_draft" text,
	"status" "sway_date_status" DEFAULT 'proposed' NOT NULL,
	"proposed_at" timestamp DEFAULT now() NOT NULL,
	"planned_for" timestamp,
	"location" text,
	"notes" text,
	"reminded_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_dating_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"platform" "sway_platform" DEFAULT 'other' NOT NULL,
	"display_name" text NOT NULL,
	"age" integer,
	"bio" text,
	"prompts" jsonb DEFAULT '[]'::jsonb,
	"photos" jsonb DEFAULT '[]'::jsonb,
	"languages" text[] DEFAULT '{}',
	"status" "sway_profile_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text,
	"rating" integer NOT NULL,
	"comment" text,
	"used_for_learning" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_match_memories" (
	"id" text PRIMARY KEY NOT NULL,
	"match_id" text NOT NULL,
	"user_id" text NOT NULL,
	"kind" "sway_memory_kind" DEFAULT 'fact' NOT NULL,
	"content" text NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"source" "sway_memory_source" DEFAULT 'user' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_matches" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"display_name" text NOT NULL,
	"platform" "sway_platform" DEFAULT 'other' NOT NULL,
	"age" integer,
	"bio" text,
	"prompts" jsonb DEFAULT '[]'::jsonb,
	"photos" jsonb DEFAULT '[]'::jsonb,
	"interests" jsonb DEFAULT '[]'::jsonb,
	"shared_interests" jsonb DEFAULT '[]'::jsonb,
	"compatibility" jsonb,
	"status" "sway_match_status" DEFAULT 'saved' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text NOT NULL,
	"role" "sway_message_role" NOT NULL,
	"content" text NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"sent_at" timestamp DEFAULT now() NOT NULL,
	"source" "sway_message_source" DEFAULT 'manual' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_telegram_links" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"chat_id" text NOT NULL,
	"username" text,
	"link_code" text NOT NULL,
	"status" "sway_telegram_link_status" DEFAULT 'pending' NOT NULL,
	"linked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "sway_telegram_links_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "sway_telegram_links_chat_id_unique" UNIQUE("chat_id")
);
--> statement-breakpoint
CREATE TABLE "sway_user_boundaries" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"category" text NOT NULL,
	"rule" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sway_user_preferences" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"dating_goal" "sway_dating_goal" DEFAULT 'exploring' NOT NULL,
	"seeking" "sway_seeking" DEFAULT 'everyone' NOT NULL,
	"age_min" integer,
	"age_max" integer,
	"languages" text[] DEFAULT '{"en"}',
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "sway_user_preferences_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "sway_user_voice_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"tone" text DEFAULT 'warm' NOT NULL,
	"formality" text DEFAULT 'casual' NOT NULL,
	"humor" text DEFAULT 'light' NOT NULL,
	"emoji_use" text DEFAULT 'occasional' NOT NULL,
	"sample_snippets" jsonb DEFAULT '[]'::jsonb,
	"languages" text[] DEFAULT '{"en"}',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "sway_user_voice_profiles_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "sway_action_logs" ADD CONSTRAINT "sway_action_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_action_logs" ADD CONSTRAINT "sway_action_logs_recommendation_id_sway_ai_recommendations_id_fk" FOREIGN KEY ("recommendation_id") REFERENCES "public"."sway_ai_recommendations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_ai_recommendations" ADD CONSTRAINT "sway_ai_recommendations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_ai_recommendations" ADD CONSTRAINT "sway_ai_recommendations_match_id_sway_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."sway_matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_ai_usage" ADD CONSTRAINT "sway_ai_usage_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_automation_permissions" ADD CONSTRAINT "sway_automation_permissions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_automation_rules" ADD CONSTRAINT "sway_automation_rules_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_automation_settings" ADD CONSTRAINT "sway_automation_settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_conversations" ADD CONSTRAINT "sway_conversations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_conversations" ADD CONSTRAINT "sway_conversations_match_id_sway_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."sway_matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_date_plans" ADD CONSTRAINT "sway_date_plans_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_date_plans" ADD CONSTRAINT "sway_date_plans_match_id_sway_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."sway_matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_dating_profiles" ADD CONSTRAINT "sway_dating_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_feedback" ADD CONSTRAINT "sway_feedback_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_match_memories" ADD CONSTRAINT "sway_match_memories_match_id_sway_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."sway_matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_match_memories" ADD CONSTRAINT "sway_match_memories_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_matches" ADD CONSTRAINT "sway_matches_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_messages" ADD CONSTRAINT "sway_messages_conversation_id_sway_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."sway_conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_telegram_links" ADD CONSTRAINT "sway_telegram_links_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_user_boundaries" ADD CONSTRAINT "sway_user_boundaries_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_user_preferences" ADD CONSTRAINT "sway_user_preferences_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sway_user_voice_profiles" ADD CONSTRAINT "sway_user_voice_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sway_action_logs_userId_idx" ON "sway_action_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_ai_recommendations_userId_idx" ON "sway_ai_recommendations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_ai_recommendations_status_idx" ON "sway_ai_recommendations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "sway_ai_usage_userId_idx" ON "sway_ai_usage" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_ai_usage_task_idx" ON "sway_ai_usage" USING btree ("task");--> statement-breakpoint
CREATE INDEX "sway_automation_rules_userId_idx" ON "sway_automation_rules" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_conversations_userId_idx" ON "sway_conversations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_conversations_matchId_idx" ON "sway_conversations" USING btree ("match_id");--> statement-breakpoint
CREATE INDEX "sway_date_plans_userId_idx" ON "sway_date_plans" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_date_plans_status_idx" ON "sway_date_plans" USING btree ("status");--> statement-breakpoint
CREATE INDEX "sway_dating_profiles_userId_idx" ON "sway_dating_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_feedback_userId_idx" ON "sway_feedback" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_match_memories_matchId_idx" ON "sway_match_memories" USING btree ("match_id");--> statement-breakpoint
CREATE INDEX "sway_match_memories_userId_idx" ON "sway_match_memories" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_matches_userId_idx" ON "sway_matches" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sway_matches_status_idx" ON "sway_matches" USING btree ("status");--> statement-breakpoint
CREATE INDEX "sway_messages_conversationId_idx" ON "sway_messages" USING btree ("conversation_id");--> statement-breakpoint
CREATE INDEX "sway_messages_sentAt_idx" ON "sway_messages" USING btree ("sent_at");--> statement-breakpoint
CREATE INDEX "sway_user_boundaries_userId_idx" ON "sway_user_boundaries" USING btree ("user_id");