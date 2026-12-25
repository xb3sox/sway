import { and, eq, inArray } from "@workspace/db";
import { account, user as users } from "@workspace/db/schema";
import { db } from "@workspace/db/server";
import { EmailTemplate } from "@workspace/email";

import { deliverAuthEmail } from "./auth-email";
import { hashKey } from "./email-budget";
import { getNetwork, isSentTwice } from "./email-gate";
import { claimEmail } from "./email-limit";
import { getSiteUrl } from "./utils";

const NOTICE_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Nobody has proven they own an unconfirmed email, so its password may belong
 * to someone who signed up with a stranger's address. Without this, the real
 * owner confirming the email would hand them the account. The owner sets a
 * password through the reset link.
 */
const dropUnprovenPassword = (userId: string) =>
  db.delete(account).where(
    and(
      eq(account.providerId, "credential"),
      inArray(
        account.userId,
        db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.id, userId), eq(users.emailVerified, false))),
      ),
    ),
  );

const getPasswordHash = async (userId: string) => {
  const [row] = await db
    .select({ password: account.password })
    .from(account)
    .where(
      and(eq(account.providerId, "credential"), eq(account.userId, userId)),
    );
  return row?.password ?? undefined;
};

interface ExistingUser {
  id: string;
  email: string;
  emailVerified: boolean;
  createdAt: Date;
}

/**
 * Sign-up answers the same whether or not the email is taken; only the
 * owner's inbox says it is.
 */
export const notifyExistingAccount = async (
  { user }: { user: ExistingUser },
  request?: Request,
) => {
  if (!user.emailVerified) {
    // The first one has sent the link already.
    if (await isSentTwice(user.createdAt, await getPasswordHash(user.id))) {
      return;
    }
    await dropUnprovenPassword(user.id);
  }

  if (!request) return;

  // For each network, so a stranger can't use up the owner's own notice.
  const key = hashKey("existing-account", user.id, getNetwork(request));
  if (!(await claimEmail(key, NOTICE_INTERVAL_MS))) return;

  await deliverAuthEmail({
    to: user.email,
    template: EmailTemplate.EXISTING_ACCOUNT,
    request,
    variables: {
      url: getSiteUrl("/auth/login").toString(),
      resetUrl: getSiteUrl("/auth/password/forgot").toString(),
    },
  });
};
