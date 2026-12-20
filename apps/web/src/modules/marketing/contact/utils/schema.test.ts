import { describe, expect, it } from "vitest";

import { CONTACT_TOPICS, contactFormSchema } from "./schema";

const message = {
  name: "Sam",
  email: "sam@example.com",
  message: "The AI stopped drafting replies.",
};

describe("contactFormSchema", () => {
  it("accepts every support topic", () => {
    for (const topic of CONTACT_TOPICS) {
      expect(contactFormSchema.safeParse({ ...message, topic }).success).toBe(
        true,
      );
    }
  });

  it("rejects a missing or unknown topic", () => {
    expect(contactFormSchema.safeParse(message).success).toBe(false);
    expect(
      contactFormSchema.safeParse({ ...message, topic: "refund-now" }).success,
    ).toBe(false);
  });
});
