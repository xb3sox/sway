import { describe, expect, it } from "vitest";

import { EmailTemplate } from "..";
import { getTemplate } from "../templates";

const URL = "https://www.yovlo.test/auth/join?invitationId=1";

const render = (organization: string, inviter = "Sam", locale = "en") =>
  getTemplate({
    id: EmailTemplate.ORGANIZATION_INVITATION,
    locale,
    variables: { url: URL, inviter, organization },
  });

describe("the names in an invitation", () => {
  it.each([
    "https://evil.example/x",
    "Win at evil.example",
    "evil\u3002example",
    "evil\u200b.example",
    "evil.\nexample",
    "me@evil.example",
    '<a href="https://evil.example">Team</a>',
    "<bold>x</bold><img src=//evil.example>",
  ])("carry no link or markup: %j", async (name) => {
    for (const locale of ["en", "es", "ar"]) {
      const { html, text } = await render(name, name, locale);
      expect(`${html} ${text}`).not.toMatch(/evil\p{Cf}*[.\u3002]\S*example/iu);
      expect(html).not.toMatch(/<img[^>]*evil|<bold/);
      expect(text).not.toMatch(/[@<>]/);
    }
  });

  it.each(["$t(auth:error.unknown)", "{{url}}", "{{inviter}}"])(
    "are never read as part of our own text: %s",
    async (name) => {
      for (const locale of ["en", "es", "ar"]) {
        const { text } = await render(name, name, locale);
        expect(text).toContain(name.replace(":error.", " error "));
      }
    },
  );

  it("are cut when they are long", async () => {
    const { text } = await render("n".repeat(5000), "m".repeat(5000));
    expect(text).not.toMatch(/n{41}|m{41}/i);
  });

  it.each([
    "Acme Inc.",
    "O'Brien & Sons",
    "\u0641\u0631\u064a\u0642 1",
    "J. Doe",
  ])("keep a usual name: %s", async (name) => {
    expect((await render(name)).text).toContain(name);
  });
});
