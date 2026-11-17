import { ac, roles } from "@workspace/auth";
import {
  createAuthClient,
  passkeyClient,
  lastLoginMethodClient,
  oneTapClient,
  anonymousClient,
  emailOTPClient,
  magicLinkClient,
  twoFactorClient,
  adminClient,
  organizationClient,
  inferAdditionalFields,
} from "@workspace/auth/client/web";
import { ExecutionSide, Platform } from "@workspace/shared/constants";

import envConfig from "../../../env.config";

import type { auth } from "@workspace/auth/server";

// One Tap only with a real Google client id — the starter placeholder must
// not load the GSI script (it injects head nodes and trips hydration).
const googleOneTapClientId = envConfig.NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID;
const hasGoogleOneTap =
  Boolean(googleOneTapClientId) && !googleOneTapClientId.includes("<your-");

export const authClient = createAuthClient({
  fetchOptions: {
    headers: {
      "x-client-platform": `${Platform.WEB}-${ExecutionSide.CLIENT}`,
    },
    throw: true,
  },
  plugins: [
    anonymousClient(),
    emailOTPClient(),
    magicLinkClient(),
    twoFactorClient(),
    adminClient(),
    organizationClient({
      ac,
      roles,
    }),
    passkeyClient(),
    lastLoginMethodClient(),
    ...(hasGoogleOneTap
      ? [oneTapClient({ clientId: googleOneTapClientId })]
      : []),
    inferAdditionalFields<typeof auth>(),
  ],
});

export type Session = typeof authClient.$Infer.Session;
