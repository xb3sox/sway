CREATE TABLE "sway_draft_call" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sway_draft_call_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sway_draft_call" ADD CONSTRAINT "sway_draft_call_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sway_draft_call_user_id_at_index" ON "sway_draft_call" USING btree ("user_id","at");--> statement-breakpoint
CREATE INDEX "sway_draft_call_at_index" ON "sway_draft_call" USING btree ("at");