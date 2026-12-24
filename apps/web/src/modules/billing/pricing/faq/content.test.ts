import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { PREMIUM_TRIAL_DAYS } from "@workspace/billing";

import { billingFaq, getBillingFaq, refundPolicyHref } from "./content";

const root = resolve(import.meta.dirname, "../../../../../../..");
const locales = ["en", "ar", "es"] as const;

const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const json = (locale: string, ns: string): Record<string, unknown> =>
  JSON.parse(
    read(`packages/i18n/src/translations/${locale}/${ns}.json`),
  ) as Record<string, unknown>;

const lookup = (tree: unknown, key: string): unknown =>
  key
    .split(".")
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === "object"
          ? (node as Record<string, unknown>)[part]
          : undefined,
      tree,
    );

const keys = [
  "pricing.note",
  "pricing.noteNoTrial",
  "pricing.refundLink",
  "pricing.faq.title",
  "pricing.descriptionFree",
  "comingLater",
  "error.plusNotOnSale",
  ...billingFaq.flatMap((key) => [
    `pricing.faq.${key}.question`,
    `pricing.faq.${key}.answer`,
  ]),
];

describe("pricing billing FAQ", () => {
  it("covers trial, cancel and refund", () => {
    expect(billingFaq).toEqual(["trial", "cancel", "refund"]);
  });

  it("explains the trial only while Plus is on sale", () => {
    expect(getBillingFaq(true)).toEqual(billingFaq);
    expect(getBillingFaq(false)).toEqual(["cancel", "refund"]);
  });

  it("links the refund policy", () => {
    expect(refundPolicyHref).toBe("/legal/refund-policy");
  });

  it.each(locales)("has every FAQ string in %s", (locale) => {
    const tree = json(locale, "billing");
    expect(keys.filter((key) => typeof lookup(tree, key) !== "string")).toEqual(
      [],
    );
  });

  it.each(locales)("takes trial days from config in %s", (locale) => {
    const answer = lookup(json(locale, "billing"), "pricing.faq.trial.answer");
    const perks = lookup(json(locale, "extension"), "account.plusPerks");
    for (const text of [answer, perks]) {
      expect(text).toContain("{{monthDays}}");
      expect(text).toContain("{{yearDays}}");
      expect(text).not.toMatch(/[0-9٠-٩]/);
    }
  });

  it.each(locales)("calls the paid plan YOVLO Plus in %s", (locale) => {
    const tree = json(locale, "billing");
    expect(lookup(tree, "plan.premium.name")).toBe("YOVLO Plus");
    expect(lookup(tree, "plan.enterprise.name")).toBe("YOVLO Plus");
    expect(lookup(json(locale, "extension"), "account.upgrade")).toContain(
      "YOVLO Plus",
    );
  });

  it.each(locales)("never says YOVLO Premium in %s", (locale) => {
    const text = ["billing", "extension", "dashboard", "marketing", "common"]
      .map((ns) => JSON.stringify(json(locale, ns)))
      .join(" ");
    expect(text).not.toMatch(/YOVLO Premium|YOVLO بريميوم/);
  });

  it.each(locales)("has a refund policy in %s matching the trial", (locale) => {
    const policy = read(
      `packages/cms/src/collections/legal/content/refund-policy/${locale}.mdx`,
    );
    expect(policy).toContain("YOVLO Plus");
    expect(policy).toContain(String(PREMIUM_TRIAL_DAYS.month));
    expect(policy).toContain(String(PREMIUM_TRIAL_DAYS.year));
    expect(policy).not.toMatch(/Premium/);
    const terms = read(
      `packages/cms/src/collections/legal/content/terms-and-conditions/${locale}.mdx`,
    );
    expect(terms).toContain(refundPolicyHref);
    expect(terms).not.toMatch(/YOVLO Premium/);
  });
});
