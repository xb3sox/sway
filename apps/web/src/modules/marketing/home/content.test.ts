import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  datePlanPoints,
  faqQuestions,
  getFaqAnswer,
  leavesItems,
  sampleDate,
  staysItems,
  steps,
  switchedOnItems,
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
  "hero.headline.lead",
  "hero.headline.accent",
  "hero.lede",
  "hero.how",
  "hero.under",
  ...[
    "label",
    "region",
    "name",
    "first",
    "mine",
    "last",
    "draft",
    "option",
    "sent",
    "note",
    "again",
    "place",
    "confirmed",
    "invite",
    "others.scam",
    "others.pending",
    "others.reply",
  ].map((key) => `sample.${key}`),
  "product.description",
  "announcement",
  "disclaimer",
  "band.title",
  "band.description",
  "band.picture",
  "band.caption",
  "steps.title",
  ...steps.flatMap((key) => [
    `steps.step.${key}.title`,
    `steps.step.${key}.body`,
  ]),
  "datePlan.title",
  "datePlan.description",
  "datePlan.picture",
  ...datePlanPoints.flatMap((key) => [
    `datePlan.points.${key}.title`,
    `datePlan.points.${key}.body`,
  ]),
  "dataFlow.title",
  "dataFlow.description",
  "dataFlow.stays.title",
  "dataFlow.ai",
  "dataFlow.off",
  "dataFlow.never.title",
  "dataFlow.never.body",
  "dataFlow.link",
  ...staysItems.map((key) => `dataFlow.stays.items.${key}`),
  ...leavesItems.map((key) => `dataFlow.leaves.items.${key}`),
  "limits.title",
  "limits.body",
  "limits.link",
  "limits.control",
  "pricingSummary.body",
  "pricingSummary.free",
  "pricingSummary.later",
  "pricingSummary.link",
  "cta.question",
  "cta.description",
  "cta.waitlist",
  "cta.draft",
  "faq.title",
  "faq.description",
  "getExtension.chrome",
  "getExtension.edge",
  "getExtension.waitlist",
  ...faqQuestions.flatMap((key) => [
    `faq.question.${key}.question`,
    `faq.question.${key}.answer`,
  ]),
  "faq.question.whichAi.answerFree",
];

const flatten = (tree: unknown): string[] =>
  typeof tree === "string"
    ? [tree]
    : tree && typeof tree === "object"
      ? Object.values(tree).flatMap(flatten)
      : [];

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

  it.each(locales)(
    "offers no paid AI in the %s FAQ until Plus sells",
    (locale) => {
      const answers = (isPlusOnSale: boolean) =>
        faqQuestions
          .map((key) =>
            lookup(marketing(locale), getFaqAnswer(key, isPlusOnSale)),
          )
          .join(" ");
      expect(answers(true)).toContain("YOVLO Cloud AI");
      expect(answers(false)).not.toContain("YOVLO Cloud");
    },
  );

  it.each(locales)("ships no template testimonials in %s", (locale) => {
    expect(marketing(locale)).not.toHaveProperty("testimonials");
  });

  it("says YOVLO is not affiliated with Tinder", () => {
    expect(lookup(marketing("en"), "disclaimer")).toMatch(
      /not affiliated with or endorsed by Tinder or Match Group/,
    );
  });

  it("loads no photo and no picture of the panel", () => {
    expect(existsSync(resolve(root, "apps/web/public/images/editorial"))).toBe(
      false,
    );
    const pictures = readdirSync(import.meta.dirname)
      .filter((file) => file.endsWith(".tsx"))
      .filter((file) =>
        /next\/image|<img|\/images\//.test(
          readFileSync(resolve(import.meta.dirname, file), "utf8"),
        ),
      );
    expect(pictures).toEqual([]);
  });

  it("never claims an automatic send for an invitation", () => {
    const claim = /automatically|on its own/i;
    const body = datePlanPoints.map((key) =>
      String(lookup(marketing("en"), `datePlan.points.${key}.body`)),
    );
    expect(body.filter((text) => claim.test(text))).toEqual([]);
    expect(body.join(" ")).toMatch(/tap Send/);
  });

  it.each([
    ["en", /Saturday/, /sample/i, /made up/],
    ["es", /sábado/, /ejemplo/i, /inventados/],
    ["ar", /السبت/, /مثال/, /خيالية/],
  ] as const)(
    "says the chats are a sample, about one Saturday (%s)",
    (locale, day, sample, madeUp) => {
      const tree = marketing(locale);
      expect(sampleDate(locale, { weekday: "long" })).toMatch(day);
      expect(lookup(tree, "sample.option")).toMatch(day);
      expect(lookup(tree, "sample.invite")).toMatch(day);
      expect(lookup(tree, "sample.label")).toMatch(sample);
      expect(lookup(tree, "band.caption")).toMatch(madeUp);
    },
  );

  it("keeps the automation limits: off, 10 seconds, one Pause", () => {
    expect(lookup(marketing("en"), "limits.control")).toMatch(
      /Autopilot is off until.*10 seconds to cancel.*one Pause/,
    );
  });

  it.each(locales)("says sync and stats are off by default (%s)", (locale) => {
    const off = /off by default|desactivadas? por defecto|متوقفة افتراضيًا/;
    for (const item of switchedOnItems)
      expect(
        lookup(marketing(locale), `dataFlow.leaves.items.${item}`),
      ).toMatch(off);
  });

  it("never uses a word the brand bans", () => {
    const banned =
      /guarantee|undetectable|safe automation|hack|unlock|effortless/i;
    const offVoice = homeKeys.filter((key) =>
      banned.test(String(lookup(marketing("en"), key))),
    );
    expect(offVoice).toEqual([]);
  });

  it("says plainly that Tinder may act against automation", () => {
    expect(lookup(marketing("en"), "limits.body")).toMatch(
      /Tinder may warn, limit or ban/,
    );
  });

  it.each([
    ["en", "not available in the EU, EEA and UK"],
    ["es", "no están disponibles en la UE, el EEE ni el Reino Unido"],
    ["ar", "غير متاحين في الاتحاد الأوروبي"],
  ] as const)("says where Autopilot is not offered (%s)", (locale, text) => {
    for (const key of ["limits.body", "safety.control.body"])
      expect(lookup(marketing(locale), key)).toContain(text);
  });

  it("names the kinds of data a hosted AI receives and what sync uploads", () => {
    const en = marketing("en");
    const ai = String(lookup(en, "dataFlow.leaves.items.draft"));
    for (const kind of [
      // Every path out: `draftFor`, `generateInsight`, `describePhoto` (ai.ts).
      /drafts/,
      /chat summaries/,
      /photo notes/,
      /profile checks/,
      // Auto mode can fall back to a hosted AI, so only a local-only setup is promised.
      /With only a local AI set up/,
      // What those prompts carry.
      /names/,
      /profile text/,
      /chat messages/,
      /notes/,
      /date plans/,
      /main photo/,
      /profile, handles and writing style/,
    ]) {
      expect(ai).toMatch(kind);
    }
    expect(lookup(en, "dataFlow.leaves.items.sync")).toMatch(
      /log of actions with their time/,
    );
    // Signed-in usage stats carry the account id, so they are not anonymous.
    expect(lookup(en, "dataFlow.leaves.items.stats")).not.toMatch(/anonymous/);
    // Sync uploads activity entries, so the log is never listed as device-only.
    expect(staysItems).not.toContain("log");
  });

  it("never says chats stay in the browser without saying what a draft sends", () => {
    const absolute =
      /stay in your browser|se quedan en tu navegador|تبقى في متصفحك/;
    expect(
      locales.flatMap((locale) =>
        flatten(marketing(locale)).filter((text) => absolute.test(text)),
      ),
    ).toEqual([]);
  });
});
