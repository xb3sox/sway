import { describe, expect, it } from "vitest";

import { getTemplate } from "..";
import { EmailTemplate } from "../../types";

const variables = {
  url: "https://www.yovlo.co/auth/login",
  resetUrl: "https://www.yovlo.co/auth/password/forgot",
};

describe("existing account email", () => {
  it.each(["en", "es", "ar"])("links to sign in and reset in %s", async (l) => {
    const { subject, html } = await getTemplate({
      id: EmailTemplate.EXISTING_ACCOUNT,
      locale: l,
      variables,
    });
    expect(html).toContain(`href="${variables.url}"`);
    expect(html).toContain(`href="${variables.resetUrl}"`);
    expect(subject).not.toContain("account.email");
  });

  it("says an account already exists", async () => {
    const { subject } = await getTemplate({
      id: EmailTemplate.EXISTING_ACCOUNT,
      locale: "en",
      variables,
    });
    expect(subject).toBe("You already have an account");
  });
});
