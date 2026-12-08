import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

describe("waitlist page", () => {
  it("has no starter template placeholders", () => {
    expect(source).not.toMatch(/turbostarter/i);
    expect(source).not.toMatch(/randomuser\.me/);
    expect(source).not.toMatch(/discord\.gg/);
    expect(source).not.toMatch(/href[:=]\s*["']#["']/);
  });
});
