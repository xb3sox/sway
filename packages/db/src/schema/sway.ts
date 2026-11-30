import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { createInsertSchema, createSelectSchema } from "../lib/zod";
import { user } from "./auth";

import type * as z from "zod";

/** A goal as SWAY keeps it (dates target + deadline). */
export interface SwayGoal {
  targetDates: number;
  datesDone: number;
  deadline: string;
  createdAt: number;
}

/** A planned or confirmed date. No match name, no chat text. */
export interface SwayDate {
  stage: "proposed" | "confirmed";
  at: number;
  when?: string;
  place?: string;
}

/** One activity log entry, without the match's name. */
export interface SwayActivity {
  kind: "like" | "pass" | "sent" | "followUp" | "invite" | "date";
  at: number;
  via?: "panel" | "auto";
}

/**
 * SWAY's opt-in cloud copy: one snapshot per user, last write wins. It holds
 * only what the web dashboard shows; chats, names and memory stay on device.
 */
export const swaySnapshot = pgTable("sway_snapshot", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  goal: jsonb().$type<SwayGoal | null>(),
  dates: jsonb().$type<SwayDate[]>().notNull().default([]),
  activity: jsonb().$type<SwayActivity[]>().notNull().default([]),
  syncedAt: timestamp().notNull().defaultNow(),
});

export const insertSwaySnapshotSchema = createInsertSchema(swaySnapshot);
export const selectSwaySnapshotSchema = createSelectSchema(swaySnapshot);

export type SelectSwaySnapshot = z.infer<typeof selectSwaySnapshotSchema>;
export type InsertSwaySnapshot = z.infer<typeof insertSwaySnapshotSchema>;

/**
 * Admitted cloud drafts, one row each, for the rolling rate limits. In the
 * database, not in memory, so the caps hold across server instances. Rows
 * older than the longest window are deleted as drafts come in, for every
 * user (in small batches), not only the one drafting.
 */
export const swayDraftCall = pgTable(
  "sway_draft_call",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    at: timestamp().notNull(),
  },
  (table) => [index().on(table.userId, table.at), index().on(table.at)],
);
