import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { pathsConfig } from "~/config/paths";

import { bannedWords, safetySections } from "./content";

const root = resolve(import.meta.dirname, "../../../../../..");
const locales = ["en", "ar", "es"] as const;

const safety = (locale: string): Record<string, unknown> =>
  (
    JSON.parse(
      readFileSync(
        resolve(
          root,
          `packages/i18n/src/translations/${locale}/marketing.json`,
        ),
        "utf8",
      ),
    ) as { safety: Record<string, unknown> }
  ).safety;

const strings = (node: unknown): string[] =>
  typeof node === "string"
    ? [node]
    : node && typeof node === "object"
      ? Object.values(node).flatMap(strings)
      : [];

const keys = [
  "label",
  "title",
  "description",
  "faqLink",
  "report.cta",
  ...safetySections.flatMap((key) => [`${key}.title`, `${key}.body`]),
];

const lookup = (tree: unknown, key: string): unknown =>
  key
    .split(".")
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === "object"
          ? (node as Record<string, unknown>)[part]
          : undefined,
      tree,
    );

describe("/safety page", () => {
  it("lives at /safety", () => {
    expect(pathsConfig.marketing.safety).toBe("/safety");
  });

  it.each(locales)("has every safety string in %s", (locale) => {
    const tree = safety(locale);
    expect(keys.filter((key) => typeof lookup(tree, key) !== "string")).toEqual(
      [],
    );
  });

  it.each(locales)("uses no banned brand words in %s", (locale) => {
    const text = strings(safety(locale)).join(" ").toLowerCase();
    expect(bannedWords.filter((word) => text.includes(word))).toEqual([]);
  });

  it("is honest that Tinder may restrict the account", () => {
    const tree = safety("en");
    expect(lookup(tree, "risk.body")).toMatch(
      /not affiliated with or endorsed by Tinder or Match Group/,
    );
    expect(lookup(tree, "risk.body")).toMatch(/cannot promise/);
    expect(lookup(tree, "control.body")).toMatch(/off by default/);
    expect(lookup(tree, "control.body")).toMatch(/10-second/);
    expect(lookup(tree, "control.body")).toMatch(/Pause/);
  });
});
