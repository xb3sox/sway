import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * `~/lib/i18n` takes the language from the page being rendered
 * (`next/root-params`). Next.js throws when a Server Action or a route handler
 * asks for it, and only at run time (#409). An action returns a reason, and
 * the page puts it into words; a route uses `@workspace/i18n/server`.
 */
const src = resolve(import.meta.dirname, "..");
const PAGE_ONLY = /from "(?:~\/lib\/i18n|next\/root-params)"/;

const files = readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter((file) => /(?<!\.test)\.tsx?$/.test(file))
  .map((file) => join(src, file));
const read = (file: string) => readFileSync(file, "utf8");

const isAction = (file: string) => /^\s*["']use server["']/m.test(read(file));
const isRoute = (file: string) =>
  /^(?:route|manifest|robots|sitemap)\.ts$/.test(relative(dirname(file), file));

/** The files of this app that a file imports, types aside. */
const imports = (file: string) =>
  [
    ...read(file).matchAll(
      /^(?:import|export|\}) (?!type )[^;]*?from "([~.][^"]*)"/gm,
    ),
  ]
    .map(([, path = ""]) =>
      path.startsWith("~/")
        ? join(src, path.slice(2))
        : resolve(dirname(file), path),
    )
    .flatMap((path) =>
      [".ts", ".tsx", "/index.ts", "/index.tsx"]
        .map((end) => path + end)
        .filter((candidate) => existsSync(candidate)),
    );

const reach = (file: string, seen = new Set<string>()): Set<string> => {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const next of imports(file)) reach(next, seen);
  return seen;
};

describe("the language of the page", () => {
  const entries = files.filter((file) => isAction(file) || isRoute(file));

  it("finds the Server Actions and the routes", () => {
    const names = entries.map((file) =>
      relative(src, file).replaceAll("\\", "/"),
    );
    expect(names).toEqual(
      expect.arrayContaining([
        "app/api/[...route]/route.ts",
        "app/manifest.ts",
        "modules/marketing/contact/actions/index.ts",
        "modules/marketing/goodbye/actions/index.ts",
      ]),
    );
  });

  it.each(entries.map((file) => [relative(src, file), file]))(
    "is never asked for by %s",
    (_, entry) => {
      const guilty = [...reach(entry)]
        .filter((file) => PAGE_ONLY.test(read(file)))
        .map((file) => relative(src, file));
      expect(guilty).toEqual([]);
    },
  );
});
