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
  const resources = clientResources(await loadLocaleResources(locale));

  return (
    <ConsentProvider locale={locale}>
      <I18nProvider
        locale={locale}
        defaultLocale={appConfig.locale}
        resources={resources}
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

/**
 * Namespaces the website never reads in the browser: the extension's strings
 * and email templates (rendered on the server). Left out of the serialized
 * resources every page ships (about 30 KB of JSON per locale).
 */
const SERVER_ONLY_NAMESPACES = new Set(["extension", "email"]);

const clientResources = (
  resources: Awaited<ReturnType<typeof loadLocaleResources>>,
) =>
  Object.fromEntries(
    Object.entries(resources).map(([language, namespaces]) => [
      language,
      Object.fromEntries(
        Object.entries(namespaces).filter(
          ([namespace]) => !SERVER_ONLY_NAMESPACES.has(namespace),
        ),
      ),
    ]),
  );
