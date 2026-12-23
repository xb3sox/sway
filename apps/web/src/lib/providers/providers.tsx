import { I18nProvider, loadLocaleResources, RtlLocales } from "@workspace/i18n";
import { DirectionProvider } from "@workspace/ui-web/direction";

import { appConfig } from "~/config/app";

import { AnalyticsProvider } from "./analytics";
import { ConsentProvider } from "./consent";
import { ThemeProvider } from "./theme";

interface ProvidersProps {
  readonly children: React.ReactNode;
  readonly locale: string;
}

/**
 * What every page needs. Marketing pages stop here; signed-in areas and
 * interactive pages add AppProviders (#290: the landing page ships less JS).
 */
export const Providers = async ({ children, locale }: ProvidersProps) => {
  // Only the strings every page uses; each route group's layout adds its own
  // (I18nResources), so a page ships only the namespaces it reads.
  const resources = await loadLocaleResources(locale, ROOT_NAMESPACES);

  return (
    <ConsentProvider locale={locale}>
      <I18nProvider
        locale={locale}
        defaultLocale={appConfig.locale}
        resources={resources}
        ns={ROOT_NAMESPACES}
      >
        <AnalyticsProvider>
          <DirectionProvider direction={RtlLocales.has(locale) ? "rtl" : "ltr"}>
            <ThemeProvider>{children}</ThemeProvider>
          </DirectionProvider>
        </AnalyticsProvider>
      </I18nProvider>
    </ConsentProvider>
  );
};

const ROOT_NAMESPACES = ["common"] as const;
