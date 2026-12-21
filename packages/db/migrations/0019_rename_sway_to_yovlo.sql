ALTER TABLE "sway_snapshot" RENAME TO "yovlo_snapshot";--> statement-breakpoint
ALTER TABLE "sway_draft_call" RENAME TO "yovlo_draft_call";--> statement-breakpoint
ALTER TABLE "yovlo_snapshot" RENAME CONSTRAINT "sway_snapshot_user_id_user_id_fk" TO "yovlo_snapshot_user_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "yovlo_draft_call" RENAME CONSTRAINT "sway_draft_call_user_id_user_id_fk" TO "yovlo_draft_call_user_id_user_id_fk";--> statement-breakpoint
ALTER INDEX "sway_snapshot_pkey" RENAME TO "yovlo_snapshot_pkey";--> statement-breakpoint
ALTER INDEX "sway_draft_call_pkey" RENAME TO "yovlo_draft_call_pkey";--> statement-breakpoint
ALTER INDEX "sway_draft_call_user_id_at_index" RENAME TO "yovlo_draft_call_user_id_at_index";--> statement-breakpoint
ALTER INDEX "sway_draft_call_at_index" RENAME TO "yovlo_draft_call_at_index";--> statement-breakpoint
ALTER SEQUENCE "sway_draft_call_id_seq" RENAME TO "yovlo_draft_call_id_seq";