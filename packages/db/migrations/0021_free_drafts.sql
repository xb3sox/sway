CREATE TABLE "yovlo_free_draft" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "yovlo_free_draft_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"reserved_until" timestamp
);
--> statement-breakpoint
ALTER TABLE "yovlo_free_draft" ADD CONSTRAINT "yovlo_free_draft_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "yovlo_free_draft_user_id_index" ON "yovlo_free_draft" USING btree ("user_id");