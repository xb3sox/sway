import { eq } from "@workspace/db";
import * as schema from "@workspace/db/schema";
import { db } from "@workspace/db/server";

// Deletes one user's SWAY preferences so the extension e2e can exercise the
// onboarding gate repeatedly on a persistent dev DB.
// Usage: tsx ./src/scripts/reset-sway.ts <email>
const email = process.argv[2] ?? "";

const user = await db.query.user.findFirst({
  where: (u, { eq: matches }) => matches(u.email, email),
});

if (user) {
  await db
    .delete(schema.userPreferences)
    .where(eq(schema.userPreferences.userId, user.id));
}

process.exit(0);
