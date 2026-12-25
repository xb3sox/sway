import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/** The legal pages say the same in every language, and what the code does. */
const legal = join(
  resolve(import.meta.dirname, "../../../.."),
  "packages/cms/src/collections/legal/content",
);
const read = (page: string, locale: string) =>
  readFileSync(join(legal, page, `${locale}.mdx`), "utf8");

const count = (text: string, pattern: RegExp) =>
  [...text.matchAll(pattern)].length;

/** Sections, bold openings, list items and links: the shape of a page. */
const shape = (text: string) => ({
  sections: count(text, /^## /gm),
  paragraphs: count(text, /^\*\*/gm),
  items: count(text, /^- /gm),
  services: [...text.matchAll(/^\| [^|]+\| ([^|]+?) +\|/gm)]
    .slice(2)
    .map((row) => row[1]),
});

/** Said by every language in its own words. */
const FACTS = {
  en: {
    waitlist: "**Waitlist.**",
    sessions: "**Sign-in sessions.**",
    limits: "a scrambled form of your IP address",
    contact: "**Contact form.**",
    uninstall: "**Uninstall form.**",
    switches: "**Safety switches.**",
    terms: "20 drafts",
    free: "20 free",
  },
  es: {
    waitlist: "**Lista de espera.**",
    sessions: "**Sesiones.**",
    limits: "una forma codificada de tu dirección IP",
    contact: "**Formulario de contacto.**",
    uninstall: "**Formulario de desinstalación.**",
    switches: "**Interruptores de seguridad.**",
    terms: "20 borradores",
    free: "20 (?:borradores )?gratis",
  },
  ar: {
    waitlist: "**قائمة الانتظار.**",
    sessions: "**جلسات تسجيل الدخول.**",
    limits: "صيغة مموّهة من عنوان IP",
    contact: "**نموذج التواصل.**",
    uninstall: "**نموذج إزالة الإضافة.**",
    switches: "**مفاتيح الأمان.**",
    terms: "20 مسودة",
    free: "المسودات الـ20 المجانية",
  },
} as const;

describe("privacy policy", () => {
  it.each(["es", "ar"])("has the same parts in %s as in English", (locale) => {
    expect(shape(read("privacy-policy", locale))).toEqual(
      shape(read("privacy-policy", "en")),
    );
  });

  it("names every service that receives data", () => {
    expect(shape(read("privacy-policy", "en")).services).toEqual([
      "Vercel",
      "Vercel Web Analytics",
      "Supabase",
      "Supabase Storage",
      "Resend",
      "Stripe",
      "RevenueCat",
      "OpenAI",
      "Sentry",
      "PostHog",
    ]);
  });

  it.each(Object.entries(FACTS))(
    "covers sessions, the waitlist and the forms (%s)",
    (locale, { free: _free, terms: _terms, ...facts }) => {
      const text = read("privacy-policy", locale);
      for (const fact of Object.values(facts)) expect(text).toContain(fact);
      // The waitlist and the contact form: WAITLIST_RETENTION_MONTHS.
      expect(count(text, /(?<!\d)12 (?:months|meses|شهرًا)/g)).toBe(2);
    },
  );
});

describe("the 20 free Cloud drafts", () => {
  it.each(Object.entries(FACTS))(
    "are in the privacy and refund pages (%s)",
    (locale, { free, terms }) => {
      for (const page of ["privacy-policy", "refund-policy"])
        expect(read(page, locale)).toMatch(new RegExp(free));
      expect(read("terms-and-conditions", locale)).toContain(terms);
    },
  );
});
