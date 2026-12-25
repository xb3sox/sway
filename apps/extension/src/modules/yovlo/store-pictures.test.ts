import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { config } from "@workspace/i18n";

import manifest from "../../../store-assets/src/pictures.json";

// The store and site pictures (store-assets/README.md): every one exists in
// every language, at the size the stores take, with alt text.
const root = resolve(__dirname, "../../../../..");
const LANGUAGES = ["en", "es", "ar"] as const;
type Language = (typeof LANGUAGES)[number];

/** Chrome Web Store and Edge Add-ons image rules; `share` is Open Graph's. */
const SIZES: Record<string, [width: number, height: number]> = {
  tile: [440, 280],
  marquee: [1400, 560],
  screenshot: [1280, 800],
  share: [1200, 630],
  site: [1200, 800],
};
const STORE_KINDS = new Set(["tile", "marquee", "screenshot"]);
/** Chrome takes 5 screenshots per language, Edge 6. */
const MAX_SCREENSHOTS = 5;
const MAX_KB = 250;

const { pictures, words } = manifest;
const fileOf = (file: string, lang: Language) =>
  resolve(root, file.replace("{lang}", lang));
const all = pictures.flatMap((picture) =>
  LANGUAGES.map((lang) => ({
    ...picture,
    lang,
    name: picture.file.replace("{lang}", lang),
    path: fileOf(picture.file, lang),
  })),
);
const isArabic = (text: string) => /[ء-ي]/.test(text);

/** Every text in a nested object. */
const lines = (value: unknown): string[] =>
  typeof value === "string"
    ? [value]
    : Object.values(value ?? {}).flatMap(lines);

/** Width, height and color type, from the PNG header. */
const readPng = (path: string) => {
  const bytes = readFileSync(path);
  expect(bytes.toString("latin1", 1, 4)).toBe("PNG");
  return {
    size: [bytes.readUInt32BE(16), bytes.readUInt32BE(20)],
    colorType: bytes[25],
  };
};

describe("store and site pictures", () => {
  it("cover every language of the product", () => {
    expect([...config.locales].sort()).toEqual([...LANGUAGES].sort());
    expect(Object.keys(words).sort()).toEqual([...LANGUAGES].sort());
    for (const { file } of pictures) expect(file).toContain("{lang}");
  });

  it("include each kind, and no more screenshots than Chrome takes", () => {
    const count = (kind: string) =>
      pictures.filter((picture) => picture.kind === kind).length;
    for (const kind of ["tile", "marquee", "share"])
      expect(count(kind)).toBe(1);
    expect(count("screenshot")).toBeGreaterThanOrEqual(1);
    expect(count("screenshot")).toBeLessThanOrEqual(MAX_SCREENSHOTS);
  });

  it.each(all)("$name has the size its place needs", (picture) => {
    expect(existsSync(picture.path)).toBe(true);
    const { size, colorType } = readPng(picture.path);
    expect(size).toEqual(SIZES[picture.kind]);
    expect([picture.width, picture.height]).toEqual(SIZES[picture.kind]);
    // 24-bit PNG without transparency, as the store dashboards ask.
    if (STORE_KINDS.has(picture.kind)) expect(colorType).toBe(2);
    expect(statSync(picture.path).size / 1024).toBeLessThan(MAX_KB);
  });

  it.each(all)("$name has alt text in its language", ({ alt, lang }) => {
    expect(alt[lang].length).toBeGreaterThan(20);
    expect(isArabic(alt[lang])).toBe(lang === "ar");
  });

  it("leave no old picture behind", () => {
    const folders = new Set(all.map(({ path }) => resolve(path, "..")));
    const known = new Set(all.map(({ path }) => path));
    const left = [...folders].flatMap((folder) =>
      readdirSync(folder)
        .map((file) => resolve(folder, file))
        .filter((path) => !known.has(path)),
    );
    expect(left).toEqual([]);
  });

  it("say that a draft is a sample and was not sent", () => {
    expect(words.en.sampleDraft).toBe("Sample draft, not sent");
    expect(words.es.sampleDraft).toMatch(/ejemplo, sin enviar$/);
    expect(words.ar.sampleDraft).toMatch(/للمثال، لم تُرسل$/);
  });

  it("name the places without Autopilot wherever they name Autopilot", () => {
    const places = {
      en: /EU, EEA and UK/,
      es: /UE, el EEE ni el Reino Unido/,
      ar: /الاتحاد الأوروبي والمنطقة الاقتصادية الأوروبية والمملكة المتحدة/,
    };
    for (const lang of LANGUAGES) {
      const texts = [
        ...lines(words[lang]),
        ...pictures.map(({ alt }) => alt[lang]),
      ];
      for (const text of texts.filter((t) =>
        /Autopilot|الوضع التلقائي/.test(t),
      ))
        expect(text).toMatch(places[lang]);
      // The free drafts wait for legal approval.
      expect(texts.join("\n")).not.toMatch(/\b20\b|free|gratis|مجان/i);
    }
  });

  it("use only the colors in docs/BRAND.md", () => {
    const brand = readFileSync(resolve(root, "docs/BRAND.md"), "utf8");
    const art = readFileSync(
      resolve(root, "apps/extension/store-assets/src/art.html"),
      "utf8",
    );
    const colors = [...art.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)];
    expect(colors.length).toBeGreaterThan(0);
    for (const [, token = "", hex = ""] of colors)
      expect(brand).toMatch(
        new RegExp(`\\| \`${token}\` +\\| \`${hex.toUpperCase()}\``),
      );
    expect(art.match(/#[0-9a-f]{3,8}\b(?=[;,)\s])/gi)).toHaveLength(
      colors.length,
    );
  });
});
