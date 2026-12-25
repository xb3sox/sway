import { resolveConsent } from "@c15t/nextjs/server";

import { getPathname } from "@workspace/i18n";

import { appConfig } from "~/config/app";
import { ConsentBanner } from "~/lib/consent/banner";
import { earlyBannerScript } from "~/lib/consent/early-banner";
import { getTranslation } from "~/lib/i18n";

import { ConsentLazy } from "./consent-ui";

import type { AllConsentNames } from "@c15t/translations";

// A hosted policy decides per region who is asked, so there the banner waits
// for c15t. Without one everybody is asked (c15t.config.ts).
const isAskedEverywhere = !process.env.NEXT_PUBLIC_C15T_BACKEND_URL;

interface ConsentProviderProps {
  readonly children: React.ReactNode;
  readonly locale: string;
}

export const ConsentProvider = async ({
  children,
  locale,
}: ConsentProviderProps) => {
  const { t } = await getTranslation({ ns: "common", locale });
  const localized = (path: string) =>
    getPathname({ path, locale, defaultLocale: appConfig.locale });
  const consentType = (key: AllConsentNames) => ({
    title: t(`consent.types.${key}.title`),
    description: t(`consent.types.${key}.description`),
  });

  return (
    <>
      {/* First: a phone needs a second or more to read a long page. */}
      <ConsentBanner
        title={t("consent.banner.title")}
        description={t("consent.banner.description")}
        links={[
          {
            href: localized("/legal/privacy-policy"),
            label: t("legal.privacy"),
          },
          {
            href: localized("/legal/cookie-policy"),
            label: t("legal.cookiePolicy"),
          },
        ]}
        actions={{
          customize: t("consent.customize"),
          reject: t("consent.rejectAll"),
          accept: t("consent.acceptAll"),
        }}
      />
      {isAskedEverywhere && (
        <script dangerouslySetInnerHTML={{ __html: earlyBannerScript }} />
      )}
      {children}
      <ConsentLazy
        state={resolveConsent({ language: locale })}
        options={{
          legalLinks: {
            privacyPolicy: {
              href: localized("/legal/privacy-policy"),
              target: "_self",
            },
            cookiePolicy: {
              href: localized("/legal/cookie-policy"),
              target: "_self",
            },
          },
          i18n: {
            locale,
            detectBrowserLanguage: false,
            messages: {
              [locale]: {
                common: {
                  acceptAll: t("consent.acceptAll"),
                  rejectAll: t("consent.rejectAll"),
                  customize: t("consent.customize"),
                  save: t("consent.save"),
                  close: t("consent.close"),
                },
                consentManagerDialog: {
                  title: t("consent.dialog.title"),
                  description: t("consent.dialog.description"),
                },
                consentTypes: {
                  necessary: consentType("necessary"),
                  measurement: consentType("measurement"),
                  marketing: consentType("marketing"),
                  experience: consentType("experience"),
                  functionality: consentType("functionality"),
                },
                legalLinks: {
                  privacyPolicy: t("legal.privacy"),
                  cookiePolicy: t("legal.cookiePolicy"),
                },
              },
            },
          },
        }}
      />
    </>
  );
};
