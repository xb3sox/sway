import { publicEnv as env } from "./public-env";

import type { AuthConfig } from "@workspace/auth";

// A typed literal, not `authConfigSchema.parse`: the schema would pull zod
// into every page's client bundle. `env.config.ts` validates the flags.
export const authConfig: AuthConfig = {
  providers: {
    password: env.NEXT_PUBLIC_AUTH_PASSWORD,
    magicLink: env.NEXT_PUBLIC_AUTH_MAGIC_LINK,
    emailOtp: env.NEXT_PUBLIC_AUTH_EMAIL_OTP,
    passkey: env.NEXT_PUBLIC_AUTH_PASSKEY,
    anonymous: false,
    oAuth: ["apple", "google"],
  },
};
