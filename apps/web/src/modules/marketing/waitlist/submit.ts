import { handle } from "@workspace/api/utils";

import { api } from "~/lib/api/client";

/** Add an email to the server-side waitlist; false if the server refused. */
export const joinWaitlist = async (email: string) => {
  try {
    await handle(api.waitlist.$post)({ json: { email } });
    return true;
  } catch {
    return false;
  }
};
