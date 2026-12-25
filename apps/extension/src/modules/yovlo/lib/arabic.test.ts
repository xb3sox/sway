import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { LISTING } from "../../../config/listing";

/**
 * The panel and the store texts: one Arabic word for each name and one set of
 * digits (docs/BRAND.md, Voice). `arabic-content.test.ts` in the website
 * checks the rest.
 */
const app = resolve(import.meta.dirname, "../../../..");
const read = (path: string) => readFileSync(join(app, path), "utf8");
const strings = (locale: string): unknown =>
  JSON.parse(
    read(`../../packages/i18n/src/translations/${locale}/extension.json`),
  );

const flatten = (value: unknown, prefix = ""): [string, string][] =>
  typeof value === "string"
    ? [[prefix, value]]
    : Object.entries(value ?? {}).flatMap(([key, child]) =>
        flatten(child, prefix ? `${prefix}.${key}` : key),
      );

const arabic = flatten(strings("ar"));
const TEXTS: [string, string][] = [
  ...arabic,
  ["listing.ts", LISTING.ar.short],
  [
    "STORE.md",
    read("STORE.md").split("### العربية (ar)")[1]?.split("\n### ")[0] ?? "",
  ],
  [
    "pictures.json",
    read("store-assets/src/pictures.json")
      .split("\n")
      .filter((line) => /[ء-ي]/.test(line))
      .join("\n"),
  ],
  [
    "capture.cjs",
    read("store-assets/src/capture.cjs")
      .split("\n")
      .filter((line) => /[ء-ي]/.test(line))
      .join("\n"),
  ],
];

/** A second word for the same thing, or the other set of digits. */
const SECOND_WORDS = [
  /Tinder|تندر/,
  /Autopilot|Copilot|الطيار|الوضع الآلي|الوضع المساعد/,
  // "التلقائي" alone, as a name. "السحب التلقائي" (auto-swipe) is a normal use.
  /(?<!(?:ال|لل)وضع |السحب )التلقائي(?!ة)/,
  // Swipe is السحب, a match is مطابقة, Tinder's Explore is «استكشاف».
  /سوايب|تمرير|تطابق(?:ات|ًا| جديد)|التطابق|Explore/,
  /[٠-٩۰-۹]/,
];

describe("Arabic panel and store texts", () => {
  it.each(SECOND_WORDS)("never use %s", (word) => {
    expect(TEXTS.filter(([, text]) => word.test(text))).toEqual([]);
  });

  it.each([
    ["Tinder", /Tinder/, /تيندر/],
    ["Autopilot", /Autopilot/, /(?:ال|لل)وضع التلقائي/],
    ["Copilot", /Copilot/, /وضع المساعد/],
  ])("say %s wherever the English does", (_, english, word) => {
    const ar = new Map(arabic);
    const missing = flatten(strings("en"))
      .filter(([key, text]) => {
        const translated = ar.get(key);
        return english.test(text) && translated && !word.test(translated);
      })
      .map(([key]) => key);
    // English repeats "Tinder" for the blue check; Arabic does not need it.
    expect(missing.filter((key) => key !== "who.verifiedOnlyDesc")).toEqual([]);
  });

  it("has a text in every language for each suggested deal-breaker", () => {
    for (const locale of ["en", "es", "ar"]) {
      const texts = new Map(flatten(strings(locale)));
      for (const key of ["smoker", "married", "longDistance", "noKids"])
        expect(texts.get(`prefs.dealBreaker.${key}`)).toBeTruthy();
    }
    const ar = new Map(arabic);
    expect(ar.get("prefs.dealBreaker.smoker")).toMatch(/[ء-ي]/);
  });
});

describe("Arabic plurals in the panel", () => {
  it("gives every counted text all six forms", () => {
    const bare = arabic
      .filter(
        ([key, text]) =>
          /\{\{count\}\}/.test(text) &&
          !/_(?:zero|one|two|few|many|other)$/.test(key),
      )
      .map(([key]) => key);
    expect(bare).toEqual([]);
  });
});

/** Dates and numbers go through `intlLocale`, which fixes Arabic to 0-9. */
it("prints dates and numbers with intlLocale, never a bare language", () => {
  const CALL =
    /(?:new Intl\.(?:Number|DateTime|RelativeTime|List)Format|\.toLocale(?:Date|Time)?String)\((?!\s*(?:intlLocale\(|"en-US))[^)]*\)?/g;
  const bare = readdirSync(join(app, "src"), {
    recursive: true,
    encoding: "utf8",
  })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\./.test(file))
    .flatMap((file) =>
      [...read(join("src", file)).matchAll(CALL)].map(
        ([call]) => `${file}: ${call}`,
      ),
    );
  expect(bare).toEqual([]);
});
