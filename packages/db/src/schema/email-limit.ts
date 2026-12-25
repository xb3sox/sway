import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Emails counted per network address, per mailbox from it and per day. In the
 * database so the caps hold across server instances. Mailbox and address
 * appear only inside a keyed hash; expired rows are swept as emails come in.
 */
export const emailLimit = pgTable(
  "email_limit",
  {
    key: text().primaryKey(),
    count: integer().notNull().default(1),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [index().on(table.expiresAt)],
);
