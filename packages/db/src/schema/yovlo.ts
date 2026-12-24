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

/** A goal as YOVLO keeps it (dates target + deadline). */
export interface YovloGoal {
  targetDates: number;
  datesDone: number;
  deadline: string;
  createdAt: number;
}

/** A planned or confirmed date. No match name, no chat text. */
export interface YovloDate {
  stage: "proposed" | "confirmed";
  at: number;
  when?: string;
}

/** One activity log entry, without the match's name. */
export interface YovloActivity {
  kind: "like" | "pass" | "sent" | "followUp" | "invite" | "date";
  at: number;
  via?: "panel" | "auto";
}

/**
 * YOVLO's opt-in cloud copy: one snapshot per user, last write wins. It holds
 * only what the web dashboard shows; chats, names and memory stay on device.
 */
export const yovloSnapshot = pgTable("yovlo_snapshot", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  goal: jsonb().$type<YovloGoal | null>(),
  dates: jsonb().$type<YovloDate[]>().notNull().default([]),
  activity: jsonb().$type<YovloActivity[]>().notNull().default([]),
  syncedAt: timestamp().notNull().defaultNow(),
});

export const insertYovloSnapshotSchema = createInsertSchema(yovloSnapshot);
export const selectYovloSnapshotSchema = createSelectSchema(yovloSnapshot);

export type SelectYovloSnapshot = z.infer<typeof selectYovloSnapshotSchema>;
export type InsertYovloSnapshot = z.infer<typeof insertYovloSnapshotSchema>;

/**
 * Admitted cloud drafts, one row each, for the rolling rate limits. In the
 * database, not in memory, so the caps hold across server instances. Rows
 * older than the longest window are deleted as drafts come in, for every
 * user (in small batches), not only the one drafting.
 */
export const yovloDraftCall = pgTable(
  "yovlo_draft_call",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    at: timestamp().notNull(),
  },
  (table) => [index().on(table.userId, table.at), index().on(table.at)],
);

/**
 * The free Cloud drafts of an account, one row each, for as long as the
 * account exists. `reservedUntil` null: used, with no record of when. A time:
 * held for a draft being written, and free again once it has passed.
 */
export const yovloFreeDraft = pgTable(
  "yovlo_free_draft",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reservedUntil: timestamp(),
  },
  (table) => [index().on(table.userId)],
);
