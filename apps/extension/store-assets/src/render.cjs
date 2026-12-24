// Renders the icons and every picture in pictures.json, at exact sizes.
// Usage (repo root): node apps/extension/store-assets/src/render.cjs
// Run capture.cjs first when the panel changed. `--out=<dir>` writes the
// pictures (not the icons) there instead, to compare them with the saved ones.
const { createRequire } = require("module");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const ext = path.resolve(__dirname, "../..");
const repo = path.resolve(ext, "../..");
const { chromium } = createRequire(path.join(ext, "package.json"))(
  "@playwright/test",
);
const sharp = createRequire(path.join(repo, "package.json"))("sharp");
const { pictures, words } = require("./pictures.json");
const boxes = require("./ui/boxes.json");

const out = process.argv
  .find((a) => a.startsWith("--out="))
  ?.slice("--out=".length);
const fileUrl = (file) => pathToFileURL(path.join(__dirname, file)).href;
const translations = (lang, file) =>
  require(
    path.join(repo, `packages/i18n/src/translations/${lang}/${file}.json`),
  );
const svg = (file) =>
  fs.readFileSync(
    path.join(repo, "packages/ui/shared/src/assets/svg", file),
    "utf8",
  );

const ICONS = [
  ["mark-small.svg", 16, "public/icons/16.png"],
  ["mark-small.svg", 32, "public/icons/32.png"],
  ["mark.svg", 48, "public/icons/48.png"],
  ["mark.svg", 128, "public/icons/128.png"],
  ["mark.svg", 1024, "store-assets/icon-1024.png"],
  // iOS masks its own corners and turns transparency black: fill the tile.
  ["mark.svg", 180, "../web/src/app/apple-icon.png", "#19181B"],
];

const renderIcons = async (browser) => {
  for (const [file, size, target, bg = "transparent"] of ICONS) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
    });
    // Inline the SVG (an about:blank page can't load file:// images).
    const svgText = fs.readFileSync(path.join(__dirname, file), "utf8");
    await page.setContent(
      `<style>*{margin:0}html,body{background:${bg}}svg{display:block;width:${size}px;height:${size}px}</style>${svgText}`,
    );
    await page.screenshot({
      path: path.join(ext, target),
      omitBackground: bg === "transparent",
    });
    await page.close();
  }
};

/** What art.html draws for one picture in one language. */
const sceneOf = ({ layout, scene }, lang) => {
  const { hero, sample } = translations(lang, "marketing");
  const w = words[lang];
  const isBrand = layout === "brand";
  return {
    layout,
    lang,
    title: isBrand
      ? [hero.headline.lead, hero.headline.accent]
      : w[scene].title.split(/(?<=\.) /),
    line: isBrand ? w.brand : w[scene].line,
    foot: isBrand ? null : w.foot,
    say:
      scene === "draft"
        ? { label: w.sampleDraft, text: sample.draft }
        : scene === "plan"
          ? { label: w.sampleInvite, text: sample.invite }
          : null,
    isFramed: scene === "stored",
    box: boxes[`${scene}-${lang}`],
    ui: {
      panel: fileUrl(`ui/${scene}-${lang}.png`),
      pop: fileUrl(`ui/${scene}-pop-${lang}.png`),
    },
    art: {
      wordmark: svg("logo-text.svg"),
      mark: svg("logo.svg"),
      sample: sample.label,
    },
  };
};

const renderPicture = async (browser, picture, lang) => {
  const { width, height, kind } = picture;
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(fileUrl("art.html"));
  await page.evaluate(
    async (scene) => {
      // The title is fitted by its real width: fonts first.
      await Promise.all([...document.fonts].map((font) => font.load()));
      globalThis.draw(scene);
      await Promise.all([...document.images].map((i) => i.decode()));
    },
    sceneOf(picture, lang),
  );
  const shot = await page.screenshot();
  await page.close();
  const file = picture.file.replace("{lang}", lang);
  const target = out ? path.resolve(out, file) : path.join(repo, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  // The stores take 24-bit PNG without alpha; the site can use fewer colors.
  const isStore = kind !== "site" && kind !== "share";
  await sharp(shot)
    .removeAlpha()
    .png(
      isStore
        ? { compressionLevel: 9, adaptiveFiltering: true }
        : { palette: true, quality: 90, effort: 10 },
    )
    .toFile(target);
};

void (async () => {
  const browser = await chromium.launch({ channel: "chromium" });
  if (!out) await renderIcons(browser);
  for (const picture of pictures)
    for (const lang of Object.keys(words))
      await renderPicture(browser, picture, lang);
  await browser.close();
  console.log("ok", pictures.length * Object.keys(words).length, "pictures");
})();
