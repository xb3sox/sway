import { and, eq, inArray } from "@workspace/db";
import { account, user as users } from "@workspace/db/schema";
import { db } from "@workspace/db/server";
import { EmailTemplate } from "@workspace/email";
import { sendEmail } from "@workspace/email/server";
import { getLocaleFromRequest } from "@workspace/i18n/server";

import { claimEmail } from "./email-limit";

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

/**
 * Sign-up answers the same whether or not the email is taken; only the
 * owner's inbox says it is.
 */
export const notifyExistingAccount = async (
  { user }: { user: { id: string; email: string; emailVerified: boolean } },
  request?: Request,
) => {
  if (!user.emailVerified) {
    await dropUnprovenPassword(user.id);
  }

  if (
    !request ||
    !(await claimEmail(`existing-account:${user.id}`, NOTICE_INTERVAL_MS))
  ) {
    return;
  }

  // Not `x-url`: whoever signs up controls that header.
  const { origin } = new URL(request.url);

  await sendEmail({
    to: user.email,
    template: EmailTemplate.EXISTING_ACCOUNT,
    locale: getLocaleFromRequest(request),
    variables: {
      url: `${origin}/auth/login`,
      resetUrl: `${origin}/auth/password/forgot`,
    },
  });
};
