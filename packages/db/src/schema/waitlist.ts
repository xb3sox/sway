import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Launch waitlist: one row per email (stored lowercased, so deduped). */
export const waitlist = pgTable("waitlist", {
  email: text().primaryKey(),
  createdAt: timestamp().notNull().defaultNow(),
});

/**
 * Waitlist signup attempts, one row each, for the rolling rate limit. `key`
 * is a hash of the client address, never the address itself. In the
 * database, not in memory, so the cap holds across server instances.
 */
export const waitlistAttempt = pgTable(
  "waitlist_attempt",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    key: text().notNull(),
    at: timestamp().notNull(),
  },
  (table) => [index().on(table.key, table.at), index().on(table.at)],
);
