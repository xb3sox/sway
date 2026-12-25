import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Words follow the code: a draft sends names, chat text and more to the chosen
 * AI (`apps/extension/src/modules/yovlo/lib/ai.ts`), so nothing may say that
 * chats or names simply stay on the device. "Stored on" is true.
 */
const root = resolve(import.meta.dirname, "../../..");
const translations = join(root, "packages/i18n/src/translations");
const blog = join(root, "packages/cms/src/collections/blog/content");
const locales = ["en", "es", "ar"] as const;

type Locale = (typeof locales)[number];

const read = (locale: Locale, namespace: string): unknown =>
  JSON.parse(
    readFileSync(join(translations, locale, `${namespace}.json`), "utf8"),
  );

const flatten = (value: unknown, prefix: string): [string, string][] =>
  typeof value === "string"
    ? [[prefix, value]]
    : Object.entries(value ?? {}).flatMap(([key, child]) =>
        flatten(child, `${prefix}.${key}`),
      );

const text = (locale: Locale, namespace: string, key: string): string =>
  new Map(flatten(read(locale, namespace), namespace)).get(
    `${namespace}.${key}`,
  ) ?? "";

const claims = [
  /\b(chats?|names?|matches|data)\b[^.:]*\bstays?\b[^.:]*\b(on (this|your|the) device|in (this|your) browser|here)\b/i,
  /(chats|nombres|datos)[^.:]*(se quedan|permanecen)[^.:]*((este|tu|el) (dispositivo|navegador)|aquí)/i,
  /(محادثات|الأسماء|بياناتك)[^.:]*(تبقى|يبقى)|(تبقى|يبقى)[^.:]*(محادثات|الأسماء|بياناتك)[^.:]*(جهاز|متصفح)/,
];

describe("what stays on the device", () => {
  it.each(locales)("%s never says chats or names stay there", (locale) => {
    const texts = [
      ...readdirSync(join(translations, locale))
        .filter((file) => file.endsWith(".json"))
        .flatMap((file) => {
          const namespace = file.replace(".json", "");
          return flatten(read(locale, namespace), namespace);
        }),
      ...readdirSync(blog).flatMap((post): [string, string][] =>
        readFileSync(join(blog, post, `${locale}.mdx`), "utf8")
          .split("\n")
          // The two local AIs: there the chat never leaves the computer.
          .filter((line) => !/on your computer|tu ordenador|حاسوبك/.test(line))
          .map((line) => [post, line]),
      ),
      ...readFileSync(join(root, "apps/extension/STORE.md"), "utf8")
        .split("\n")
        .filter((line) => !line.startsWith("- [x]"))
        .map((line): [string, string] => ["STORE.md", line]),
    ];
    expect(
      texts
        .filter(([, value]) => claims.some((claim) => claim.test(value)))
        .map((entry) => entry.join(": ")),
    ).toEqual([]);
  });

  const kinds: Record<Locale, RegExp[]> = {
    en: [/names/i, /chat/, /profile/, /notes/, /plans/, /style/],
    es: [/nombres/i, /chat/, /perfil/, /notas/, /planes/, /estilo/],
    ar: [/الأسماء/, /المحادث/, /ملف|الملفات/, /ملاحظات/, /خطط/, /أسلوب/],
  };

  it.each(
    locales.flatMap((locale) =>
      [
        ["marketing", "welcome.privacy"],
        ["billing", "plan.free.description"],
        ["billing", "plan.premium.description"],
        ["billing", "plan.enterprise.description"],
        ["extension", "ai.cloudDesc"],
        ["extension", "ai.hostedNote"],
        ["extension", "settings.useCloudDesc"],
        ["extension", "settings.useCloudFree"],
      ].map(([namespace = "", key = ""]) => ({ locale, namespace, key })),
    ),
  )(
    "$locale $namespace:$key names what the AI receives",
    ({ locale, namespace, key }) => {
      const value = text(locale, namespace, key);
      for (const kind of kinds[locale]) expect(value).toMatch(kind);
    },
  );
});

describe("directions that match the product", () => {
  it.each(locales)("%s dashboard names the panel's own menu", (locale) => {
    const path = ["title", "tab.app", "privacy", "sync"]
      .map((key) => text(locale, "extension", `settings.${key}`))
      .join(locale === "ar" ? " ← " : " → ");
    for (const key of ["tester", "steps.sync"])
      expect(text(locale, "dashboard", `user.yovlo.empty.${key}`)).toContain(
        path,
      );
  });

  it.each([
    ["en", /authenticator app/, /email|phone/],
    ["es", /app autenticadora/, /correo|teléfono/],
    ["ar", /تطبيق المصادقة/, /بريد|هاتف/],
  ] as const)("%s two-factor names the app", (locale, app, sent) => {
    const value = text(locale, "auth", "account.twoFactor.description");
    expect(value).toMatch(app);
    expect(value).not.toMatch(sent);
  });
});
