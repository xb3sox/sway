import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const BLOG_DIR = fileURLToPath(
  new URL(
    "../../../../packages/cms/src/collections/blog/content/",
    import.meta.url,
  ),
);

const LOCALES = ["en", "es", "ar"];

/** docs/BRAND.md "Words we never use", plus their es/ar forms. */
const BANNED = [
  /guarantee/i,
  /undetectable/i,
  /safe automation/i,
  /\bhack/i,
  /\bunlock/i,
  /effortless/i,
  /garantiz/i,
  /indetectable/i,
  /desbloque/i,
  /sin esfuerzo/i,
  /مضمون/,
  /نضمن/,
  /بلا مجهود|دون مجهود|بدون مجهود/,
];

const posts = readdirSync(BLOG_DIR);

describe("blog content", () => {
  it("has no starter sample posts", () => {
    expect(posts).not.toContain("quick-tips-to-improve-your-skills-right-away");
    expect(posts).not.toContain(
      "step-by-step-guide-to-building-your-first-product",
    );
  });

  it("has 3+ posts, each in en, es and ar", () => {
    expect(posts.length).toBeGreaterThanOrEqual(3);
    for (const post of posts)
      expect(readdirSync(`${BLOG_DIR}${post}`).sort()).toEqual(
        LOCALES.map((locale) => `${locale}.mdx`).sort(),
      );
  });

  it.each(
    posts.flatMap((post) => LOCALES.map((locale) => `${post}/${locale}`)),
  )("%s honors the brand's banned words and the Tinder disclaimer", (file) => {
    const text = readFileSync(`${BLOG_DIR}${file}.mdx`, "utf8");
    for (const word of BANNED) expect(text).not.toMatch(word);
    expect(text).toMatch(file.endsWith("/ar") ? /تيندر/ : /Tinder/);
    expect(text).toMatch(/Match Group/);
  });
});
