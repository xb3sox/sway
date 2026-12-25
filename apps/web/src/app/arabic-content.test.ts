import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * One Arabic word for each name and one set of digits (docs/BRAND.md, Voice).
 * The panel and the store texts have the same test in the extension. The
 * legal pages are left out: their wording is the owner's to change.
 */
const root = resolve(import.meta.dirname, "../../../..");
const translations = join(root, "packages/i18n/src/translations");
const blog = join(root, "packages/cms/src/collections/blog/content");

const TINDER = "تيندر";
const AUTOPILOT = /(?:ال|لل)وضع التلقائي/;

/** A second word for the same thing, or the other set of digits. */
const SECOND_WORDS = [
  /Tinder|تندر/,
  /Autopilot|الطيار|الوضع الآلي/,
  // "التلقائي" alone, as a name. "السحب التلقائي" (auto-swipe) is a normal use.
  /(?<!(?:ال|لل)وضع |السحب |الاختيار )التلقائي(?!ة)/,
  // Swipe is السحب, a match is مطابقة.
  /سوايب|(?<!شريط )تمرير|التمرير|تطابق(?:ات|ًا| جديد)|التطابق/,
  /[٠-٩۰-۹]/,
];

const flatten = (value: unknown, prefix = ""): [string, string][] =>
  typeof value === "string"
    ? [[prefix, value]]
    : Object.entries(value ?? {}).flatMap(([key, child]) =>
        flatten(child, prefix ? `${prefix}.${key}` : key),
      );

const namespace = (locale: string, file: string) =>
  flatten(JSON.parse(readFileSync(join(translations, locale, file), "utf8")));

const FILES = readdirSync(join(translations, "ar")).filter(
  (file) => file.endsWith(".json") && file !== "extension.json",
);

const TEXTS: [string, string][] = [
  ...FILES.flatMap((file) =>
    namespace("ar", file).map(([key, text]): [string, string] => [
      `${file} ${key}`,
      text,
    ]),
  ),
  ...readdirSync(blog).map((post): [string, string] => [
    `blog ${post}`,
    readFileSync(join(blog, post, "ar.mdx"), "utf8"),
  ]),
];

describe("Arabic content", () => {
  it.each(SECOND_WORDS)("never uses %s", (word) => {
    expect(TEXTS.filter(([, text]) => word.test(text))).toEqual([]);
  });

  it.each([
    ["Tinder", /Tinder/, new RegExp(TINDER)],
    ["Autopilot", /Autopilot/, AUTOPILOT],
  ])("says %s wherever the English does", (_, english, arabic) => {
    const missing = FILES.flatMap((file) => {
      const ar = new Map(namespace("ar", file));
      return namespace("en", file)
        .filter(([key, text]) => {
          const translated = ar.get(key);
          return english.test(text) && translated && !arabic.test(translated);
        })
        .map(([key]) => `${file} ${key}`);
    });
    expect(missing).toEqual([]);
  });
});

describe("date plan", () => {
  it.each([
    ["en", "seven days"],
    ["es", "siete días"],
    ["ar", "الأيام السبعة"],
  ])("offers the next seven days in %s", (locale, days) => {
    const body = new Map(namespace(locale, "marketing.json")).get(
      "datePlan.points.when.body",
    );
    expect(body).toContain(days);
  });
});

/** Dates and numbers go through `intlLocale`, which fixes Arabic to 0-9. */
describe("printed dates and numbers", () => {
  const sources = ["apps/web/src", "packages/ui/web/src"].flatMap((dir) =>
    readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file))
      .map((file) => join(root, dir, file)),
  );
  const CALL =
    /(?:new Intl\.(?:Number|DateTime|RelativeTime|List)Format|\.toLocale(?:Date|Time)?String)\((?!\s*(?:intlLocale\(|"en-US|"default"))[^)]*\)?/g;

  it("never uses dayjs for words: it has no Arabic here, and prints ٣", () => {
    const words = sources.filter((file) =>
      /\.(?:fromNow|toNow|humanize)\(/.test(readFileSync(file, "utf8")),
    );
    expect(words).toEqual([]);
  });

  it("uses intlLocale, never a bare language", () => {
    const bare = sources.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(CALL)].map(
        ([call]) => `${file.slice(root.length + 1)}: ${call}`,
      ),
    );
    // A DOM attribute, never read by a person.
    expect(
      bare.filter(
        (call) => !call.endsWith("calendar.tsx: .toLocaleDateString()"),
      ),
    ).toEqual([]);
  });
});
