import { lt } from "@workspace/db";
import { verification } from "@workspace/db/schema";
import { db } from "@workspace/db/server";
import { EmailTemplate } from "@workspace/email";
import { sendEmail } from "@workspace/email/server";
import { getLocaleFromRequest } from "@workspace/i18n/server";

const NOTICE_INTERVAL_MS = 60 * 60 * 1000;

/**
 * True at most once an hour per account, so sign-up can't be used to flood
 * someone's inbox. One upsert, so concurrent sign-ups can't both win.
 */
const claimNotice = async (userId: string) => {
  const key = `existing-account:${userId}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + NOTICE_INTERVAL_MS);

  const claimed = await db
    .insert(verification)
    .values({ id: key, identifier: key, value: "sent", expiresAt })
    .onConflictDoUpdate({
      target: verification.id,
      set: { expiresAt },
      setWhere: lt(verification.expiresAt, now),
    })
    .returning({ id: verification.id });

  return claimed.length > 0;
};

/**
 * Sign-up answers the same whether or not the email is taken; only the
 * owner's inbox says it is. The links carry no token: an unverified account
 * may have been opened by someone else with a password they know.
 */
export const notifyExistingAccount = async (
  { user }: { user: { id: string; email: string } },
  request?: Request,
) => {
  if (!request || !(await claimNotice(user.id))) {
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
