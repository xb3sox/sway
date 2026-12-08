CREATE TABLE "waitlist" (
	"email" text PRIMARY KEY NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "waitlist_attempt" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "waitlist_attempt_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"key" text NOT NULL,
	"at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE INDEX "waitlist_attempt_key_at_index" ON "waitlist_attempt" USING btree ("key","at");--> statement-breakpoint
CREATE INDEX "waitlist_attempt_at_index" ON "waitlist_attempt" USING btree ("at");