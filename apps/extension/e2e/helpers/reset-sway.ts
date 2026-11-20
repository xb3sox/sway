import { execSync } from "node:child_process";

/**
 * Deletes the SWAY preferences of one user directly in the database, so a
 * spec can exercise the onboarding gate repeatedly on a persistent dev DB.
 * Runs the auth package's reset script (DATABASE_URL comes from e2e/env.ts
 * via process.env; the auth package resolves @workspace/db).
 */
export const resetSwayPreferences = (email: string) => {
  execSync(
    `pnpm -F @workspace/auth exec tsx ./src/scripts/reset-sway.ts ${JSON.stringify(email)}`,
    { stdio: "pipe", env: process.env },
  );
};
