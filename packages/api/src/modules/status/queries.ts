import { sql } from "@workspace/db";
import { db } from "@workspace/db/server";

export const pingDatabase = async () => {
  await db.execute(sql`SELECT 1`);
};
