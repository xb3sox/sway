import { describe, expect, it } from "vitest";

import { getTemplate } from "..";
import { EmailTemplate, LifecycleEmailTemplate } from "../../types";

const LOCALES = ["en", "es", "ar"] as const;
const URL = "https://yovlo.test/dashboard";
const UNSUBSCRIBE_URL = "https://yovlo.test/api/email/unsubscribe?token=abc";

const cases = Object.values(LifecycleEmailTemplate).flatMap((id) =>
  LOCALES.map((locale) => [id, locale] as const),
);

describe.each(cases)("%s email (%s)", (id, locale) => {
  const render = () =>
    getTemplate({
      id,
      locale,
      variables: { url: URL, unsubscribeUrl: UNSUBSCRIBE_URL },
    });

  it("matches the snapshot", async () => {
    const { subject, text } = await render();
    expect({ subject, text }).toMatchSnapshot();
  });

  it("links the CTA and the unsubscribe page", async () => {
    const { html, text } = await render();
    expect(html).toContain(`href="${URL}"`);
    expect(html).toContain(UNSUBSCRIBE_URL.replace("&", "&amp;"));
    expect(text).not.toMatch(/lifecycle\.|footer\./);
  });

  it("sets the document language and direction", async () => {
    const { html } = await render();
    expect(html).toContain(`lang="${locale}"`);
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
  });
});

it("lists five lifecycle emails, all registered", () => {
  const ids = Object.values(LifecycleEmailTemplate);
  expect(ids).toHaveLength(5);
  expect(Object.values(EmailTemplate)).toEqual(expect.arrayContaining(ids));
});
