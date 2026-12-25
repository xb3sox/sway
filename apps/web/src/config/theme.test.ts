import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const web = resolve(__dirname, "../..");

describe("web theme default", () => {
  // Its colors are measured against docs/BRAND.md in the extension's
  // design-md.test.ts.
  it("is the orange brand theme", () => {
    expect(readFileSync(resolve(web, "env.config.ts"), "utf8")).toMatch(
      /NEXT_PUBLIC_THEME_COLOR: z\s*\.enum\(ThemeColor\)\s*\.optional\(\)\s*\.default\(ThemeColor\.ORANGE\)/,
    );
    expect(readFileSync(resolve(web, ".env.example"), "utf8")).toMatch(
      /^NEXT_PUBLIC_THEME_COLOR="orange"$/m,
    );
  });
});
