import { useEffect } from "react";

import {
  I18nProvider as I18nClientProvider,
  RtlLocales,
} from "@workspace/i18n";
import { DirectionProvider } from "@workspace/ui-web/direction";

import { appConfig } from "~/config/app";
import { useLocale } from "~/lib/i18n";

export const I18nProvider = ({ children }: { children: React.ReactNode }) => {
  const { data: locale, isLoading } = useLocale();

  useEffect(() => {
    if (locale) {
      document.documentElement.lang = locale;
      document.documentElement.dir = RtlLocales.has(locale) ? "rtl" : "ltr";
    }
  }, [locale]);

  if (isLoading) return null;

  return (
    <I18nClientProvider locale={locale} defaultLocale={appConfig.locale}>
      <DirectionProvider
        direction={RtlLocales.has(locale ?? appConfig.locale) ? "rtl" : "ltr"}
      >
        {children}
      </DirectionProvider>
    </I18nClientProvider>
  );
};
