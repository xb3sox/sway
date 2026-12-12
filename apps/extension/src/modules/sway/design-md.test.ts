import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// DESIGN.md's token table must match the default theme the panel ships with.
const root = resolve(__dirname, "../../../../..");
const design = readFileSync(resolve(root, "DESIGN.md"), "utf8");
const css = readFileSync(
  resolve(root, "packages/ui/shared/src/styles/themes/variables.css"),
  "utf8",
);

const VARS: Record<string, string> = {
  Primary: "primary",
  "On primary": "primary-foreground",
  Ring: "ring",
  Background: "background",
  Card: "card",
  Foreground: "foreground",
  Muted: "muted",
  "Muted foreground": "muted-foreground",
  Border: "border",
  Success: "success",
  Danger: "destructive",
};

// The panel is built with VITE_THEME_COLOR=orange (see DESIGN.md), so read that
// theme's block: light variables first, then its nested `@variant dark`.
const orange =
  css
    .split(':is(:root[data-theme="orange"], [data-theme="orange"]) {')[1]
    ?.split(":is(")[0] ?? "";
const [lightBlock = "", darkBlock = ""] = orange.split("@variant dark {");

const variant = (mode: "light" | "dark") =>
  mode === "light" ? lightBlock : darkBlock;

const OKLCH = /oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+)%)?\)/;

const toHex = (value: string) => {
  const m = OKLCH.exec(value);
  if (!m) throw new Error(`Not an oklch value: ${value}`);
  const [l0, c, h] = [
    Number(m[1]),
    Number(m[2]),
    (Number(m[3]) * Math.PI) / 180,
  ];
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l = (l0 + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const md = (l0 - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (l0 - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * md + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * md - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * md + 1.707614701 * s,
  ];
  const channels = linear.map((x) => {
    const v = Math.min(1, Math.max(0, x));
    return Math.round(
      255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055),
    );
  });
  if (m[4]) channels.push(Math.round((Number(m[4]) / 100) * 255));
  return `#${channels.map((n) => n.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
};

const themeHex = (mode: "light" | "dark", name: string) => {
  const line = variant(mode)
    .split("\n")
    .find((row) => row.trim().startsWith(`--${name}:`));
  if (!line) throw new Error(`--${name} missing from the ${mode} theme`);
  return toHex(line);
};

const rows = design
  .split("\n")
  .map((line) => line.split("|").map((cell) => cell.trim()))
  .filter((cells) => cells[1] !== undefined && cells[1] in VARS)
  .map(([, token = "", light, dark]) => ({ token, light, dark }));

describe("DESIGN.md tokens", () => {
  it("lists every checked token", () => {
    expect(rows.map((row) => row.token)).toEqual(Object.keys(VARS));
  });

  it.each(rows)(
    "$token matches the theme in light and dark",
    ({ token, light, dark }) => {
      const name = VARS[token] ?? "";
      expect({ light, dark }).toEqual({
        light: `\`${themeHex("light", name)}\``,
        dark: `\`${themeHex("dark", name)}\``,
      });
    },
  );
});

describe("extension default theme", () => {
  const read = (path: string) => readFileSync(resolve(root, path), "utf8");

  it("is the orange theme DESIGN.md checks", () => {
    expect(read("apps/extension/env.config.ts")).toMatch(
      /VITE_THEME_COLOR: z\.enum\(ThemeColor\)\.optional\(\)\.default\(ThemeColor\.ORANGE\)/,
    );
    expect(read("apps/extension/.env.example")).toMatch(
      /^VITE_THEME_COLOR="orange"$/m,
    );
  });
});
