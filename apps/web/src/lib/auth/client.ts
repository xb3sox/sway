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
import { ac, roles } from "@workspace/auth/rbac";
import { ExecutionSide, Platform } from "@workspace/shared/constants";

import { publicEnv } from "~/config/public-env";

import type { auth } from "@workspace/auth/server";

// One Tap only with a real Google client id — the starter placeholder must
// not load the GSI script (it injects head nodes and trips hydration).
const googleOneTapClientId = publicEnv.NEXT_PUBLIC_GOOGLE_ONE_TAP_CLIENT_ID;

// Exported so callers only invoke `authClient.oneTap` when the client plugin
// is actually registered. Without the plugin the proxy method still issues
// POST /api/auth/one-tap, which does not exist (404 on every login page).
export const googleOneTapEnabled =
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
    ...(googleOneTapEnabled
      ? [oneTapClient({ clientId: googleOneTapClientId })]
      : []),
    inferAdditionalFields<typeof auth>(),
  ],
});

export type Session = typeof authClient.$Infer.Session;
