import { APIError } from "better-auth/api";

import { isSubscriptionActive } from "@workspace/billing";
import { getCustomersWithPurchasesByReferenceId } from "@workspace/billing/server";

import { ACCOUNT_DELETION_BLOCKED } from "./link";
import { getOrganizationsBlockingAccountDeletion } from "./server";

import type { DatabaseHooks } from "../hooks/types";
import type { GenericEndpointContext } from "better-auth";

/** The one answer to "may this account be deleted now?". Throws if not. */
export const assertAccountCanBeDeleted = async (userId: string) => {
  const blockingOrganizations = await getOrganizationsBlockingAccountDeletion({
    userId,
  });

  if (blockingOrganizations.length > 0) {
    throw new APIError("BAD_REQUEST", {
      code: ACCOUNT_DELETION_BLOCKED,
      message:
        "You cannot delete your account because you are the sole owner of one or more organizations.",
    });
  }

  const customers = await getCustomersWithPurchasesByReferenceId(userId);

  if (
    customers.some(({ subscriptions }) =>
      subscriptions.some(isSubscriptionActive),
    )
  ) {
    throw new APIError("BAD_REQUEST", {
      code: ACCOUNT_DELETION_BLOCKED,
      message:
        "You cannot delete your account because you have active subscriptions.",
    });
  }
};

/** Routes that remove an account without `user.deleteUser.beforeDelete`. */
const REMOVAL_ROUTES = new Set([
  "/admin/remove-user",
  "/delete-anonymous-user",
]);

const isRemovalRoute = (ctx: GenericEndpointContext | null) =>
  !!ctx && REMOVAL_ROUTES.has(ctx.path);

/** Better Auth removes a guest who has just signed in to a real account. */
const isGuestRemoval = (userId: string, ctx: GenericEndpointContext | null) => {
  const signedInAs = ctx?.context.newSession?.user.id;
  return !!signedInAs && signedInAs !== userId;
};

/**
 * Better Auth removes the sessions first, then the linked accounts, then the
 * user. These run before the first row goes, and after the route has checked
 * who is asking, so nobody else learns the answer.
 */
export const accountRemovalHooks = {
  session: {
    delete: {
      before: async ({ userId, expiresAt }, ctx) => {
        // On sign-in, an ended session is only being cleared away.
        const isEnded = expiresAt <= new Date();
        if (isRemovalRoute(ctx) || (!isEnded && isGuestRemoval(userId, ctx))) {
          await assertAccountCanBeDeleted(userId);
        }
      },
    },
  },
  account: {
    delete: {
      before: async ({ userId }, ctx) => {
        if (isRemovalRoute(ctx)) await assertAccountCanBeDeleted(userId);
      },
    },
  },
} satisfies DatabaseHooks;
