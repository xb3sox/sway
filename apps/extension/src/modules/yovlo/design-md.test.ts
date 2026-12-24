import { readdirSync, readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { ThemeMode, themes, toHex } from "@workspace/ui";

// docs/BRAND.md's color table is what the panel, the website and the emails
// must ship: it has to match the default theme, and every pair must be readable.
const root = resolve(__dirname, "../../../../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const modes = [ThemeMode.LIGHT, ThemeMode.DARK] as const;
type Mode = (typeof modes)[number];
type Token = keyof (typeof themes)["orange"][Mode];

const JOBS: Record<string, Token> = {
  "Not sent yet": "draft",
  "Text on not sent": "draft-foreground",
  "Draft edge": "draft-edge",
  Sent: "sent",
  "Text on sent": "sent-foreground",
  Theirs: "theirs",
  "Text on theirs": "theirs-foreground",
  Confirmed: "success",
  "Text on confirmed": "success-foreground",
  Stop: "destructive",
  "Text on stop": "destructive-foreground",
  Press: "primary",
  "Text on press": "primary-foreground",
  "Focus ring": "ring",
  Page: "background",
  Card: "card",
  Text: "foreground",
  "Quiet text": "muted-foreground",
  Line: "border",
  "Button edge": "input",
};

const rows = read("docs/BRAND.md")
  .split("\n")
  .map((line) => line.split("|").map((cell) => cell.trim()))
  .filter((cells) => (cells[1] ?? "") in JOBS && cells[2]?.startsWith("`"))
  .map(([, job = "", token, light, dark]) => ({ job, token, light, dark }));

/** The value the guide promises, so the contrast checks measure the guide. */
const color = (mode: Mode, token: Token) => {
  const row = rows.find((r) => r.token === `\`${token}\``);
  const hex = /#[0-9A-F]{6}/.exec(row?.[mode] ?? "")?.[0];
  if (!hex) throw new Error(`${token} has no ${mode} color in docs/BRAND.md`);
  return hex;
};

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** `top` at `alpha` over `base`, as the browser paints `bg-token/15`. */
const over = (top: string, base: string, alpha: number) => {
  const below = channels(base);
  return `#${channels(top)
    .map((v, i) => Math.round(v * alpha + (below[i] ?? 0) * (1 - alpha)))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
};

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = channels(hex)
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => x - y,
  );
  return (high + 0.05) / (low + 0.05);
};

const TEXT_PAIRS: Array<[Token, Token]> = [
  ["draft-foreground", "draft"],
  ["sent-foreground", "sent"],
  ["theirs-foreground", "theirs"],
  ["success-foreground", "success"],
  ["destructive-foreground", "destructive"],
  ["primary-foreground", "primary"],
  ...(["background", "card"] as const).flatMap((ground) =>
    (
      [
        "foreground",
        "muted-foreground",
        "primary",
        "success",
        "destructive",
      ] as const
    ).map((text): [Token, Token] => [text, ground]),
  ),
  ["muted-foreground", "theirs"],
  ["foreground", "theirs"],
];

const both = <T extends unknown[]>(pairs: T[]) =>
  modes.flatMap((mode) => pairs.map((pair) => [mode, ...pair] as const));

describe("docs/BRAND.md colors", () => {
  it("describe the extension's default theme", () => {
    expect(read("apps/extension/env.config.ts")).toMatch(
      /VITE_THEME_COLOR: z\.enum\(ThemeColor\)\.optional\(\)\.default\(ThemeColor\.ORANGE\)/,
    );
    expect(read("apps/extension/.env.example")).toMatch(
      /^VITE_THEME_COLOR="orange"$/m,
    );
  });

  it("list every job once, with its token", () => {
    expect(rows.map(({ job, token }) => [job, token])).toEqual(
      Object.entries(JOBS).map(([job, token]) => [job, `\`${token}\``]),
    );
  });

  it.each(Object.entries(JOBS))("%s matches the theme", (job, token) => {
    const row = rows.find((r) => r.job === job);
    expect({ light: row?.light, dark: row?.dark }).toEqual({
      light: `\`${toHex(themes.orange.light[token])}\``,
      dark: `\`${toHex(themes.orange.dark[token])}\``,
    });
  });

  it.each(modes)("%s: quiet fills share the grey of theirs", (mode) => {
    const { theirs, muted, secondary, accent } = themes.orange[mode];
    expect({ muted, secondary, accent }).toEqual({
      muted: theirs,
      secondary: theirs,
      accent: theirs,
    });
  });

  it("the CSS file is built from the theme object", () => {
    const css = read("packages/ui/shared/src/styles/themes/variables.css");
    // The default theme is written twice: on :root, and under its own name.
    const blocks = [
      css.split(":root {")[1]?.split(":is(")[0] ?? "",
      css
        .split(':is(:root[data-theme="orange"], [data-theme="orange"]) {')[1]
        ?.split(":is(")[0] ?? "",
    ];
    for (const block of blocks) {
      const [light = "", dark = ""] = block.split("@variant dark {");
      for (const [mode, text] of [
        [ThemeMode.LIGHT, light],
        [ThemeMode.DARK, dark],
      ] as const) {
        for (const [token, [l, c, h]] of Object.entries(themes.orange[mode])) {
          expect(text).toContain(`--${token}: oklch(${l} ${c} ${h}`);
        }
      }
    }
  });
});

describe("stop buttons in every theme", () => {
  const cases = Object.entries(themes).flatMap(([name, theme]) =>
    modes.map((mode) => [name, mode, theme[mode]] as const),
  );

  // `bg-destructive`, and `hover:bg-destructive/90` over the page or a card.
  it.each(cases)("%s %s reads at 4.5:1, also on hover", (_, __, theme) => {
    const text = toHex(theme["destructive-foreground"]);
    const fill = toHex(theme.destructive);
    const hovers = [theme.background, theme.card].map((ground) =>
      over(fill, toHex(ground), 0.9),
    );
    for (const ground of [fill, ...hovers]) {
      expect(contrast(text, ground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("contrast of the color table", () => {
  it.each(both(TEXT_PAIRS))(
    "%s: %s on %s reads at 4.5:1",
    (mode, text, ground) => {
      expect(
        contrast(color(mode, text), color(mode, ground)),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(modes)("%s: button and field edges show at 3:1", (mode) => {
    for (const ground of ["background", "card"] as const) {
      expect(
        contrast(color(mode, "input"), color(mode, ground)),
      ).toBeGreaterThanOrEqual(3);
    }
  });

  // Controls draw it as `ring-ring/50`, so it is measured half see-through.
  it.each(modes)("%s: the focus ring shows at 3:1 as drawn", (mode) => {
    for (const ground of ["background", "card", "theirs"] as const) {
      const base = color(mode, ground);
      expect(
        contrast(over(color(mode, "ring"), base, 0.5), base),
      ).toBeGreaterThanOrEqual(3);
    }
  });

  // On a solid fill the theme's ring would vanish, so globals.css swaps it for
  // the fill's own text color.
  it.each([
    ["peach", "draft"],
    ["primary", "primary"],
  ] as const)("the focus ring shows at 3:1 on a %s fill", (fill, token) => {
    const text = `${token}-foreground` as const;
    expect(read("packages/ui/shared/src/styles/globals.css")).toMatch(
      new RegExp(`\\.bg-${fill}\\)? \\* \\{\\s*--ring: var\\(--${text}\\);`),
    );
    for (const mode of modes) {
      const ground = color(mode, token);
      expect(
        contrast(over(color(mode, text), ground, 0.5), ground),
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("outline buttons that sit on peach are solid in dark", () => {
    expect(
      read("apps/web/src/modules/marketing/install/store-buttons.tsx"),
    ).toMatch(/text-foreground dark:bg-background dark:hover:bg-muted/);
    // `buttonVariants` alone only joins classes: the see-through fill would win.
    expect(
      read("apps/web/src/modules/marketing/install/store-buttons.tsx"),
    ).toMatch(/cn\(\s*buttonVariants\(/);
  });

  it("the draft field uses the draft edge", () => {
    for (const screen of ["chat", "plan-date"]) {
      expect(
        read(
          `apps/extension/src/modules/yovlo/components/screens/${screen}.tsx`,
        ),
      ).toMatch(/border-draft-edge bg-draft/);
    }
  });

  it("a draft you can edit has an outline at 3:1", () => {
    // Light: the brown edge against the peach. Dark: the peach on the card.
    expect(
      contrast(color("light", "draft-edge"), color("light", "draft")),
    ).toBeGreaterThanOrEqual(3);
    expect(
      contrast(color("dark", "draft-edge"), color("dark", "card")),
    ).toBeGreaterThanOrEqual(3);
  });

  it.each(modes)("%s: a stop badge link reads on hover", (mode) => {
    const badge = read("packages/ui/web/src/components/badge.tsx");
    const hover = /\[a\]:hover:bg-destructive\/(\d+)/.exec(badge)?.[1] ?? "100";
    const text = color(mode, "destructive");
    for (const ground of ["background", "card"] as const) {
      expect(
        contrast(text, over(text, color(mode, ground), Number(hover) / 100)),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  // The tinted labels of the panel kit (`bg-success/15`, `bg-destructive/15`,
  // 10% for stop in dark).
  it.each(modes)("%s: confirmed and stop labels read on their tint", (mode) => {
    const stop = mode === "dark" ? 0.1 : 0.15;
    for (const [token, alpha] of [
      ["success", 0.15],
      ["destructive", stop],
    ] as const) {
      const text = color(mode, token);
      expect(
        contrast(text, over(text, color(mode, "card"), alpha)),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("what the brand removed stays removed", () => {
  const SOURCES = ["apps/extension/src", "apps/web/src", "packages"];
  const files = SOURCES.flatMap((dir) =>
    readdirSync(resolve(root, dir), { recursive: true, withFileTypes: true })
      .filter(
        (entry) =>
          entry.isFile() &&
          [".css", ".svg", ".ts", ".tsx"].includes(extname(entry.name)) &&
          !/\.test\.tsx?$/.test(entry.name) &&
          !/[\\/](node_modules|dist|\.[^\\/]+)([\\/]|$)/.test(
            entry.parentPath.slice(root.length),
          ),
      )
      .map((entry) => resolve(entry.parentPath, entry.name))
      .map((file) => ({
        path: file.slice(root.length + 1).replaceAll("\\", "/"),
        source: readFileSync(file, "utf8"),
      })),
  );
  const using = (pattern: RegExp) =>
    files.filter((f) => pattern.test(f.source)).map((f) => f.path);

  it("scans the shipped source", () => {
    expect(files.length).toBeGreaterThan(500);
  });

  it.each([
    ["lavender", /lavender|#eadcf8|#33293f/i],
    [
      "butter",
      /(--|\b(bg|text|border|from|to|fill)-)butter\b|#fff0be|#40391f/i,
    ],
    ["violet #8b5cf6", /#8b5cf6/i],
    ["#030712", /#030712/i],
    ["the old pale and dark peach", /#ffe5d2(?!" fill-rule)|#4b332b/i],
    ["persimmon", /#fa5425|#bc3209|#ff7043/i],
    [
      "the old orange of the tab glow and the likes chart",
      /rgb\((240 76 20|255 120 60|255 150 90|255 236 220)\b|#b86c4f|#e6a583/i,
    ],
    ["Instrument Serif", /instrument[ _-]?serif|font-accent/i],
  ])("no %s", (_, pattern) => {
    expect(using(pattern)).toEqual([]);
  });

  it("no old name for draft in the panel", () => {
    expect(
      using(/\b(bg|text|border|from|to|via)-(peach|on-tint)\b/).filter((path) =>
        path.startsWith("apps/extension/"),
      ),
    ).toEqual([]);
  });

  // docs/BRAND.md, "The peach rule": nothing waits on the dashboard.
  it("no peach on the dashboard or its billing page", () => {
    expect(
      using(/\b(bg|text|border)-(peach|draft|on-tint)\b/).filter((path) =>
        /^apps\/web\/src\/(modules\/(yovlo|billing\/settings|common\/layout\/dashboard)|app\/\[locale\]\/dashboard)\//.test(
          path,
        ),
      ),
    ).toEqual([]);
  });

  it("no focus ring in any color but ink", () => {
    expect(
      using(
        /focus(-visible|-within)?:(ring|outline)-(destructive|success|draft|peach)/,
      ),
    ).toEqual([]);
  });

  it("an invalid field keeps the ink ring", () => {
    expect(using(/invalid[^\s"]*:ring-destructive/)).toEqual([]);
  });
});
