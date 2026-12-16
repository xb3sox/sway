import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../../../../..");
const locales = ["en", "es", "ar"] as const;
const emptyKeys = [
  "title",
  "description",
  "steps.install",
  "steps.signIn",
  "steps.sync",
  "privacy",
  "cta",
];

const read = (locale: string) =>
  JSON.parse(
    readFileSync(
      resolve(root, `packages/i18n/src/translations/${locale}/dashboard.json`),
      "utf8",
    ),
  ) as { user: { sway: { empty: Record<string, unknown> } } };

const pick = (source: Record<string, unknown>, path: string) =>
  path
    .split(".")
    .reduce<unknown>(
      (value, key) =>
        typeof value === "object" && value !== null
          ? (value as Record<string, unknown>)[key]
          : undefined,
      source,
    );

describe("Nothing synced yet copy", () => {
  it.each(locales)("has every empty-state key in %s", (locale) => {
    const { empty } = read(locale).user.sway;
    for (const key of emptyKeys) {
      const value = pick(empty, key);
      expect(typeof value).toBe("string");
      expect(value).not.toBe("");
    }
  });
});
