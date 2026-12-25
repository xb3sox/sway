import { BetterAuthOptions } from "better-auth";

import type { createAuthMiddleware } from "better-auth/api";

export type DatabaseHooks = NonNullable<BetterAuthOptions["databaseHooks"]>;

/** What a hook around every auth route gets. */
export type HookContext = Parameters<
  Parameters<typeof createAuthMiddleware>[0]
>[0];
