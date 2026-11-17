DROP INDEX "sway_conversations_matchId_idx";--> statement-breakpoint
ALTER TABLE "sway_telegram_links" ADD COLUMN "code_expires_at" timestamp;--> statement-breakpoint
DELETE FROM "sway_conversations" a USING "sway_conversations" b WHERE a."user_id" = b."user_id" AND a."match_id" = b."match_id" AND a."id" > b."id";--> statement-breakpoint
ALTER TABLE "sway_conversations" ADD CONSTRAINT "sway_conversations_user_match_unique" UNIQUE("user_id","match_id");