import { NuqsAdapter } from "nuqs/adapters/next/app";

import { I18nProvider, loadLocaleResources } from "@workspace/i18n";

import { appConfig } from "~/config/app";
import { QueryClientProvider } from "~/lib/query/client";

import { AnalyticsProvider } from "./analytics";
import { ConsentProvider } from "./consent";
import { FlagsProvider } from "./flags";
import { MonitoringProvider } from "./monitoring";
import { ThemeProvider } from "./theme";

interface ProvidersProps {
  readonly children: React.ReactNode;
  readonly locale: string;
}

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
        <QueryClientProvider>
          <NuqsAdapter>
            <AnalyticsProvider>
              <MonitoringProvider>
                <FlagsProvider>
                  <ThemeProvider>{children}</ThemeProvider>
                </FlagsProvider>
              </MonitoringProvider>
            </AnalyticsProvider>
          </NuqsAdapter>
        </QueryClientProvider>
      </I18nProvider>
    </ConsentProvider>
  );
};

const ROOT_NAMESPACES = ["common"] as const;
