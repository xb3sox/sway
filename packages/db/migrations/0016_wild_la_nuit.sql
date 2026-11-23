CREATE TABLE "sway_snapshot" (
	"user_id" text PRIMARY KEY NOT NULL,
	"goal" jsonb,
	"dates" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"activity" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"synced_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sway_snapshot" ADD CONSTRAINT "sway_snapshot_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;