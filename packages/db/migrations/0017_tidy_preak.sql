CREATE TABLE "sway_draft_usage" (
	"user_id" text NOT NULL,
	"window" text NOT NULL,
	"window_start" timestamp NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "sway_draft_usage_user_id_window_window_start_pk" PRIMARY KEY("user_id","window","window_start")
);
--> statement-breakpoint
ALTER TABLE "sway_draft_usage" ADD CONSTRAINT "sway_draft_usage_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;