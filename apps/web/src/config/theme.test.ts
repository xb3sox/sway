import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const web = resolve(__dirname, "../..");

describe("web theme default", () => {
  // DESIGN.md: persimmon primary. The old violet brand fails WCAG AA
  // contrast (white on #8B5CF6 is 4.05:1).
  it("is the orange brand theme", () => {
    expect(readFileSync(resolve(web, "env.config.ts"), "utf8")).toMatch(
      /NEXT_PUBLIC_THEME_COLOR: z\s*\.enum\(ThemeColor\)\s*\.optional\(\)\s*\.default\(ThemeColor\.ORANGE\)/,
    );
    expect(readFileSync(resolve(web, ".env.example"), "utf8")).toMatch(
      /^NEXT_PUBLIC_THEME_COLOR="orange"$/m,
    );
  });
});
