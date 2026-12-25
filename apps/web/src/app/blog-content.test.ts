import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const BLOG_DIR = fileURLToPath(
  new URL(
    "../../../../packages/cms/src/collections/blog/content/",
    import.meta.url,
  ),
);

const PUBLIC_DIR = fileURLToPath(new URL("../../public", import.meta.url));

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

  it.each(
    posts.flatMap((post) => LOCALES.map((locale) => [post, locale] as const)),
  )(
    "%s has a picture in %s, with alt text in that language",
    (post, locale) => {
      const text = readFileSync(`${BLOG_DIR}${post}/${locale}.mdx`, "utf8");
      const field = (name: string) =>
        new RegExp(`^${name}: (.+)$`, "m").exec(text)?.[1] ?? "";
      const picture = field("thumbnail");
      expect(picture).toMatch(new RegExp(`-${locale}\\.png$`));
      expect(existsSync(`${PUBLIC_DIR}${picture}`)).toBe(true);
      const alt = field("thumbnailAlt");
      expect(alt.length).toBeGreaterThan(20);
      expect(/[ء-ي]/.test(alt)).toBe(locale === "ar");
    },
  );
});
