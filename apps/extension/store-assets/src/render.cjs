// Renders every store asset from the sources in this folder, at exact sizes.
// Usage (repo root): node apps/extension/store-assets/src/render.cjs
// Run capture.cjs first when the panel UI changed.
const { createRequire } = require("module");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const ext = path.resolve(__dirname, "../..");
const { chromium } = createRequire(path.join(ext, "package.json"))(
  "@playwright/test",
);
const out = path.resolve(__dirname, "..");
const url = (file, hash = "") =>
  `${pathToFileURL(path.join(__dirname, file)).href}${hash}`;

const ICONS = [
  ["mark-small.svg", 16, "public/icons/16.png"],
  ["mark-small.svg", 32, "public/icons/32.png"],
  ["mark.svg", 48, "public/icons/48.png"],
  ["mark.svg", 128, "public/icons/128.png"],
  ["mark.svg", 1024, "store-assets/icon-1024.png"],
  // iOS masks its own corners and turns transparency black: fill the tile.
  ["mark.svg", 180, "../web/src/app/apple-icon.png", "#F2490C"],
];
const ART = [
  ["small", 440, 280, "promo-small-440x280.png"],
  ["marquee", 1400, 560, "promo-marquee-1400x560.png"],
  ["shot-1", 1280, 800, "screenshot-1-1280x800.png"],
  ["shot-2", 1280, 800, "screenshot-2-1280x800.png"],
  ["shot-3", 1280, 800, "screenshot-3-1280x800.png"],
  ["shot-4", 1280, 800, "screenshot-4-1280x800.png"],
  ["shot-ar-1", 1280, 800, "screenshot-ar-1-1280x800.png"],
  ["shot-ar-2", 1280, 800, "screenshot-ar-2-1280x800.png"],
  ["shot-ar-3", 1280, 800, "screenshot-ar-3-1280x800.png"],
  ["og", 1200, 630, "../../web/src/app/opengraph-image.png"],
];

void (async () => {
  const browser = await chromium.launch({ channel: "chromium" });
  for (const [svg, size, file, bg = "transparent"] of ICONS) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
    });
    // Inline the SVG (an about:blank page can't load file:// images).
    const svgText = fs.readFileSync(path.join(__dirname, svg), "utf8");
    await page.setContent(
      `<style>*{margin:0}html,body{background:${bg}}svg{display:block;width:${size}px;height:${size}px}</style>${svgText}`,
    );
    await page.screenshot({
      path: path.join(ext, file),
      omitBackground: bg === "transparent",
    });
    await page.close();
  }
  for (const [id, width, height, file] of ART) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(url("art.html", `#${id}`));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, file) });
    await page.close();
  }
  await browser.close();
  console.log("ok");
})();
