import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Landing-page waitlist: one row per email (lowercased), nothing else. */
export const waitlist = pgTable("waitlist", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  email: text().notNull().unique(),
  createdAt: timestamp().notNull().defaultNow(),
});

/**
 * Waitlist signups per client (a hash of its IP, never the IP itself) in
 * the current fixed window, for the rate limit. In the database so the cap
 * holds across server instances.
 */
export const waitlistAttempt = pgTable(
  "waitlist_attempt",
  {
    key: text().primaryKey(),
    windowStart: timestamp({ withTimezone: true }).notNull().defaultNow(),
    count: integer().notNull().default(1),
  },
  // The sweep finds stale clients by window start.
  (table) => [index().on(table.windowStart)],
);
