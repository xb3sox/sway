import { APIError, createAuthMiddleware } from "better-auth/api";

import { PASSWORD_LENGTH } from "./schema";

import type { BetterAuthPlugin } from "better-auth";

/** The rule for a new password, also when an admin creates the account. */
export const passwordRule = {
  id: "password-rule",
  hooks: {
    before: [
      {
        matcher: ({ path }) => path === "/admin/create-user",
        handler: createAuthMiddleware((ctx) => {
          const password: unknown = ctx.body?.password;
          if (
            typeof password === "string" &&
            password.length < PASSWORD_LENGTH.min
          ) {
            throw new APIError("BAD_REQUEST", { code: "PASSWORD_TOO_SHORT" });
          }
          return Promise.resolve();
        }),
      },
    ],
  },
} satisfies BetterAuthPlugin;
