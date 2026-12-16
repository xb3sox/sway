import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  faqQuestions,
  features,
  heroFacts,
  heroImage,
  heroPanel,
} from "./content";

const root = resolve(import.meta.dirname, "../../../../../..");
const locales = ["en", "ar", "es"] as const;

const marketing = (locale: string): Record<string, unknown> =>
  JSON.parse(
    readFileSync(
      resolve(root, `packages/i18n/src/translations/${locale}/marketing.json`),
      "utf8",
    ),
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

const homeKeys = [
  "home.seo.title",
  "home.seo.description",
  "product.title",
  "product.description",
  "product.screenshot",
  "announcement",
  "disclaimer",
  "hero.panel",
  ...heroFacts.map((key) => `hero.facts.${key}`),
  "features.label",
  "features.title",
  "features.description",
  "faq.label",
  "faq.title",
  "faq.description",
  "getExtension.chrome",
  "getExtension.edge",
  "getExtension.waitlist",
  ...features.flatMap((feature) => [
    `features.feature.${feature.key}.title`,
    `features.feature.${feature.key}.description`,
    `features.feature.${feature.key}.alt`,
  ]),
  ...faqQuestions.flatMap((key) => [
    `faq.question.${key}.question`,
    `faq.question.${key}.answer`,
  ]),
];

const publicFile = (src: string) => resolve(root, "apps/web/public", `.${src}`);

describe("home page content", () => {
  it.each(locales)("has every home string in %s, branded YOVLO", (locale) => {
    const tree = marketing(locale);
    const missing = homeKeys.filter(
      (key) => typeof lookup(tree, key) !== "string",
    );
    const offBrand = homeKeys.filter((key) =>
      /sway|turbostarter/i.test(String(lookup(tree, key))),
    );
    expect(missing).toEqual([]);
    expect(offBrand).toEqual([]);
  });

  it.each(locales)("ships no template testimonials in %s", (locale) => {
    expect(marketing(locale)).not.toHaveProperty("testimonials");
  });

  it("says YOVLO is not affiliated with Tinder", () => {
    expect(lookup(marketing("en"), "disclaimer")).toMatch(
      /not affiliated with or endorsed by Tinder or Match Group/,
    );
  });

  it("uses real panel captures that exist", () => {
    const images = [
      ...features.map(({ image }) => image),
      ...locales.map((locale) => heroImage(locale).src),
      ...locales.map((locale) => heroPanel(locale).src),
    ];
    expect(images.filter((src) => !existsSync(publicFile(src)))).toEqual([]);
  });

  it("shows the Arabic panel on the Arabic page", () => {
    expect(heroImage("ar").src).toMatch(/-ar\./);
    expect(heroImage("en").src).not.toMatch(/-ar\./);
    expect(heroPanel("ar").src).toMatch(/-ar\./);
    expect(heroPanel("es").src).not.toMatch(/-ar\./);
  });
});
