import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const root = resolve(import.meta.dirname, "../../../../../../..");
const locales = ["en", "ar", "es"] as const;
const templateWords = /momentum|john doe|get in touch with us today/i;

describe("waitlist page", () => {
  it("has no starter template placeholders", () => {
    expect(source).not.toMatch(/turbostarter/i);
    expect(source).not.toMatch(/randomuser\.me/);
    expect(source).not.toMatch(/discord\.gg/);
    expect(source).not.toMatch(/href[:=]\s*["']#["']/);
  });

  it("uses the marketing chrome: no own main, one h1, no gradient (#303)", () => {
    expect(source).not.toMatch(/<main\b/);
    expect(source.match(/as="h1"|<h1\b/g)).toHaveLength(1);
    expect(source).not.toMatch(/gradient/i);
  });

  it.each(locales)("has no launch-template copy in %s", (locale) => {
    const marketing = readFileSync(
      resolve(root, `packages/i18n/src/translations/${locale}/marketing.json`),
      "utf8",
    );
    expect(marketing).not.toMatch(templateWords);
  });

  it.each([
    ["es", "Recopila emails antes del lanzamiento oficial", "Juan Pérez"],
    ["ar", "اجمع عناوين البريد قبل الإطلاق الرسمي", "محمد أحمد"],
  ])(
    "%s waitlist description and contact name are not template values",
    (locale, description, name) => {
      const marketing = JSON.parse(
        readFileSync(
          resolve(
            root,
            `packages/i18n/src/translations/${locale}/marketing.json`,
          ),
          "utf8",
        ),
      ) as {
        waitlist: { description: string };
        contact: { form: { name: { placeholder: string } } };
      };
      expect(marketing.waitlist.description).not.toBe(description);
      expect(marketing.contact.form.name.placeholder).not.toBe(name);
    },
  );

  it("auth layout no longer uses the stock background photo", () => {
    const layout = readFileSync(
      new URL("../../auth/layout.tsx", import.meta.url),
      "utf8",
    );
    expect(layout).not.toMatch(/auth-background/);
  });
});
