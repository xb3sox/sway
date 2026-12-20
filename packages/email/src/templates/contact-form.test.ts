import { describe, expect, it } from "vitest";

import { getTemplate } from ".";
import { EmailTemplate } from "../types";

const variables = {
  name: "Sam",
  email: "sam@example.com",
  message: "My Tinder account was banned.",
};

describe("contact form email", () => {
  it("puts the topic in the subject so the inbox can be triaged", async () => {
    const { subject, text } = await getTemplate({
      id: EmailTemplate.CONTACT_FORM,
      locale: "en",
      variables: { ...variables, topic: "billing" },
    });
    expect(subject).toBe(
      "[Billing or refund] You've received a new contact form submission",
    );
    expect(text).toContain("Billing or refund");
  });

  it("keeps the plain subject without a topic", async () => {
    const { subject } = await getTemplate({
      id: EmailTemplate.CONTACT_FORM,
      locale: "en",
      variables,
    });
    expect(subject).toBe("You've received a new contact form submission");
  });
});
