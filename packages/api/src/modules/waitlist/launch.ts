import { sendEmail } from "@workspace/email/server";
import { config, isLocale } from "@workspace/i18n/config";

/**
 * The launch email to one entry. Deliberately no bulk send: the owner decides
 * who gets it and when.
 */
export const sendLaunchEmail = (
  { email, locale, unsubscribeToken }: LaunchRecipient,
  origin: string,
) => {
  const language = isLocale(locale) ? locale : config.defaultLocale;
  const query = `?token=${unsubscribeToken}`;

  return sendEmail({
    to: email,
    template: "waitlist-launch",
    locale: language,
    variables: {
      url: `${origin}/${language}`,
      unsubscribeUrl: `${origin}/${language}/waitlist/unsubscribe${query}`,
    },
    headers: {
      "List-Unsubscribe": `<${origin}/api/waitlist/unsubscribe${query}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
};

interface LaunchRecipient {
  readonly email: string;
  readonly locale: string | null;
  readonly unsubscribeToken: string;
}
