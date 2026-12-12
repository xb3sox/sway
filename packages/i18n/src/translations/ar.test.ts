import { describe, expect, it } from "vitest";

import arAuth from "./ar/auth.json";
import arEmail from "./ar/email.json";
import arOrganization from "./ar/organization.json";
import enAuth from "./en/auth.json";
import enEmail from "./en/email.json";
import enOrganization from "./en/organization.json";

/** Values allowed to equal English: brand and product names. */
const ALLOWLIST = new Set(["YOVLO"]);

const NAMESPACES = {
  auth: { en: enAuth, ar: arAuth },
  email: { en: enEmail, ar: arEmail },
  organization: { en: enOrganization, ar: arOrganization },
};

const flatten = (value: unknown, prefix = ""): Record<string, string> =>
  typeof value === "string"
    ? { [prefix]: value }
    : Object.fromEntries(
        Object.entries(value ?? {}).flatMap(([key, child]) =>
          Object.entries(flatten(child, prefix ? `${prefix}.${key}` : key)),
        ),
      );

const tokens = (value: string) =>
  [...value.matchAll(/{{\s*\w+\s*}}|<\/?\w+>/g)].map(([token]) => token).sort();

/** CLDR plural categories Arabic needs (i18next picks them via Intl.PluralRules). */
const AR_PLURALS = new Intl.PluralRules("ar").resolvedOptions()
  .pluralCategories;
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

const expectedArKeys = (enKeys: string[]) =>
  [
    ...new Set(
      enKeys.flatMap((key) =>
        PLURAL_SUFFIX.test(key)
          ? AR_PLURALS.map((form) => key.replace(PLURAL_SUFFIX, `_${form}`))
          : [key],
      ),
    ),
  ].sort();

describe.each(Object.entries(NAMESPACES))("ar %s translations", (_, files) => {
  const en = flatten(files.en);
  const ar = flatten(files.ar);

  it("has the English keys, with every Arabic plural form", () => {
    expect(Object.keys(ar).sort()).toEqual(expectedArKeys(Object.keys(en)));
  });

  /** English source for an Arabic key; extra plural forms map to `_other`. */
  const source = (key: string) =>
    en[key] ?? en[key.replace(PLURAL_SUFFIX, "_other")] ?? "";

  it("translates every user-facing string", () => {
    const untranslated = Object.keys(ar).filter(
      (key) =>
        !ar[key]?.trim() ||
        (ar[key] === source(key) && !ALLOWLIST.has(source(key))),
    );
    expect(untranslated).toEqual([]);
  });

  it("keeps placeholders and tags", () => {
    const mismatched = Object.keys(ar).filter(
      (key) => tokens(ar[key] ?? "").join() !== tokens(source(key)).join(),
    );
    expect(mismatched).toEqual([]);
  });
});
