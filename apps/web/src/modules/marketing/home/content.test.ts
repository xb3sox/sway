import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  aiOptions,
  datePlanPhoto,
  datePlanPoints,
  faqQuestions,
  getFaqAnswer,
  guards,
  heroFacts,
  heroImage,
  heroPanel,
  leavesItems,
  staysItems,
  steps,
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
  "hero.photo",
  "band.title",
  "band.description",
  "product.description",
  "product.screenshot",
  "announcement",
  "disclaimer",
  "hero.panel",
  ...heroFacts.map((key) => `hero.facts.${key}`),
  "steps.label",
  "steps.title",
  "steps.description",
  ...steps.flatMap(({ key }) => [
    `steps.step.${key}.title`,
    `steps.step.${key}.body`,
    `steps.step.${key}.alt`,
  ]),
  "inside.voice.title",
  "inside.voice.body",
  "inside.modes.title",
  "inside.modes.body",
  "inside.ai.title",
  "inside.ai.body",
  ...aiOptions.map((key) => `inside.ai.options.${key}`),
  "inside.language.title",
  "inside.language.body",
  "inside.language.alt",
  ...[
    "them",
    "draft1",
    "draft2",
    "draft3",
    "suggested",
    "send",
    "sent",
    "cancel",
    "auto",
    "play",
    "pause",
  ].map((key) => `inside.demo.${key}`),
  "datePlan.label",
  "datePlan.title",
  "datePlan.description",
  "datePlan.photo",
  ...datePlanPoints.flatMap((key) => [
    `datePlan.points.${key}.title`,
    `datePlan.points.${key}.body`,
  ]),
  "dataFlow.title",
  "dataFlow.description",
  "dataFlow.stays.title",
  "dataFlow.leaves.title",
  "dataFlow.link",
  ...staysItems.map((key) => `dataFlow.stays.items.${key}`),
  ...leavesItems.map((key) => `dataFlow.leaves.items.${key}`),
  "limits.title",
  "limits.body",
  "limits.link",
  ...guards.flatMap((key) => [
    `limits.guard.${key}.title`,
    `limits.guard.${key}.body`,
  ]),
  "cta.question",
  "cta.description",
  "features.label",
  "features.title",
  "features.description",
  "faq.label",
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

const publicFile = (src: string) => resolve(root, "apps/web/public", `.${src}`);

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

  it("uses real panel captures that exist", () => {
    const images = [
      "/images/panel/today-ar.png",
      ...locales.map((locale) => heroImage(locale).src),
      ...locales.map((locale) => heroPanel(locale).src),
      ...steps.map(({ image }) => image),
    ];
    expect(images.filter((src) => !existsSync(publicFile(src)))).toEqual([]);
  });

  it("shows the date planning photo and never claims an automatic send", () => {
    expect(existsSync(publicFile(datePlanPhoto.src))).toBe(true);
    const claim = /automatically|on its own/i;
    const body = datePlanPoints.map((key) =>
      String(lookup(marketing("en"), `datePlan.points.${key}.body`)),
    );
    expect(body.filter((text) => claim.test(text))).toEqual([]);
    expect(body.join(" ")).toMatch(/tap Send/);
    expect(String(lookup(marketing("en"), "datePlan.photo"))).toMatch(
      /illustration/,
    );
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

  it("shows the Arabic panel on the Arabic page", () => {
    expect(heroImage("ar").src).toMatch(/-ar\./);
    expect(heroImage("en").src).not.toMatch(/-ar\./);
    expect(heroPanel("ar").src).toMatch(/-ar\./);
    expect(heroPanel("es").src).not.toMatch(/-ar\./);
  });
});
