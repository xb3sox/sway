ALTER TABLE "waitlist" ADD COLUMN "locale" text;--> statement-breakpoint
ALTER TABLE "waitlist" ADD COLUMN "unsubscribe_token" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_unsubscribeToken_unique" UNIQUE("unsubscribe_token");