import { APIError } from "better-auth/api";

import { ACCOUNT_DELETION_BLOCKED } from "./link";
import { hasChargeableSubscription } from "./open-subscription";
import { getOrganizationsBlockingAccountDeletion } from "./server";

import type { DatabaseHooks } from "../hooks/types";
import type { GenericEndpointContext } from "better-auth";

const assertNoOrganization = async (userId: string) => {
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
};

/** The one answer to "may this account be deleted now?". Throws if not. */
export const assertAccountCanBeDeleted = async (userId: string) => {
  await assertNoOrganization(userId);
  subscriptionsAskedAt.delete(userId);
  await assertNoSubscription(userId);
};

/**
 * One deletion takes a few seconds and passes several guards in one request. Stripe is asked
 * at the first one only: a later no would leave half an account behind. What
 * is paid in between ends after the deletion (`endLateSubscriptions`).
 */
const DELETION_MS = 30_000;
const subscriptionsAskedAt = new Map<string, number>();

const assertNoSubscription = async (userId: string) => {
  if (await hasChargeableSubscription(userId)) {
    throw new APIError("BAD_REQUEST", {
      code: ACCOUNT_DELETION_BLOCKED,
      message:
        "You cannot delete your account because you have a subscription that can still charge you.",
    });
  }
  subscriptionsAskedAt.set(userId, Date.now());
};

/** For the guards on each row: the same answer, without asking twice. */
export const assertDeletionMayGoOn = async (userId: string) => {
  const askedAt = subscriptionsAskedAt.get(userId) ?? 0;
  if (Date.now() - askedAt < DELETION_MS) {
    await assertNoOrganization(userId);
    return;
  }
  await assertAccountCanBeDeleted(userId);
};

export const endDeletion = (userId: string) => {
  subscriptionsAskedAt.delete(userId);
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
          await assertDeletionMayGoOn(userId);
        }
      },
    },
  },
  account: {
    delete: {
      before: async ({ userId }, ctx) => {
        if (isRemovalRoute(ctx)) await assertDeletionMayGoOn(userId);
      },
    },
  },
} satisfies DatabaseHooks;
