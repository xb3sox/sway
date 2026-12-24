import { handle } from "@workspace/api/utils";
import { isLocale } from "@workspace/i18n/config";

import { api } from "~/lib/api/client";

/** Add an email to the server-side waitlist; false if the server refused. */
export const joinWaitlist = async (email: string, language: string) => {
  const locale = isLocale(language) ? language : undefined;
  try {
    await handle(api.waitlist.$post)({ json: { email, locale } });
    return true;
  } catch {
    return false;
  }
};

/** Remove the entry that owns this link token; false if the server refused. */
export const leaveWaitlist = async (token: string) => {
  try {
    await handle(api.waitlist.unsubscribe.$post)({ query: { token } });
    return true;
  } catch {
    return false;
  }
};
