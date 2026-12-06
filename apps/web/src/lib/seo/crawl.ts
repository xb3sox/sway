/** Routes crawlers skip: app-only pages and the starter's demo pages. */
const BLOCKED = ["/api", "/dashboard", "/auth", "/blog", "/waitlist"];

/** Each blocked route, bare and under every locale ("/es/blog"). */
export const disallowedPaths = (locales: readonly string[]) => [
  ...BLOCKED,
  ...locales.flatMap((locale) => BLOCKED.map((path) => `/${locale}${path}`)),
];
