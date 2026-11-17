DROP INDEX "sway_conversations_matchId_idx";--> statement-breakpoint
ALTER TABLE "sway_telegram_links" ADD COLUMN "code_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "sway_conversations" ADD CONSTRAINT "sway_conversations_user_match_unique" UNIQUE("user_id","match_id");