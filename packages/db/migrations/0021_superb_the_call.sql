-- One profile per user: remove duplicates first (keep newest) or the
-- unique constraint fails on existing data.
DELETE FROM "sway_dating_profiles" a
  USING "sway_dating_profiles" b
  WHERE a."user_id" = b."user_id"
    AND (a."updated_at" < b."updated_at"
      OR (a."updated_at" = b."updated_at" AND a."id" < b."id"));--> statement-breakpoint
DROP INDEX "sway_dating_profiles_userId_idx";--> statement-breakpoint
ALTER TABLE "sway_dating_profiles" ADD CONSTRAINT "sway_dating_profiles_user_unique" UNIQUE("user_id");