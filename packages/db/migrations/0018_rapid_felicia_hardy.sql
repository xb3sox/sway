ALTER TABLE "sway_automation_permissions" ALTER COLUMN "platform" SET DEFAULT 'any';--> statement-breakpoint
UPDATE "sway_automation_permissions" SET "platform" = 'any' WHERE "platform" IS NULL;--> statement-breakpoint
ALTER TABLE "sway_automation_permissions" ALTER COLUMN "platform" SET NOT NULL;