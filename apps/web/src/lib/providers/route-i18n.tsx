import { I18nResources, loadLocaleResources } from "@workspace/i18n";

import { getLocale } from "~/lib/i18n";

import type { config } from "@workspace/i18n";

interface RouteI18nProps {
  /** Namespaces this route group's client components read, besides common. */
  readonly ns: readonly (typeof config.namespaces)[number][];
  readonly children: React.ReactNode;
}

/** Ships a route group's translations to the browser, and only those. */
export const RouteI18n = async ({ ns, children }: RouteI18nProps) => {
  const locale = await getLocale();
  const resources = await loadLocaleResources(locale, ns);

  return <I18nResources resources={resources}>{children}</I18nResources>;
};

/** Signed-in areas (dashboard, admin): every web namespace. */
export const DASHBOARD_NAMESPACES = [
  "admin",
  "auth",
  "billing",
  "dashboard",
  "marketing",
  "organization",
] as const;
