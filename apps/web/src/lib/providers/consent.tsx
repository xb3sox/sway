import { ConsentBanner, ConsentDialog, ConsentRoot } from "@c15t/nextjs";
import { resolveConsent } from "@c15t/nextjs/server";

import { getTranslation } from "~/lib/i18n";
import { ClientOnly } from "~/modules/common/client-only";

import type { AllConsentNames } from "@c15t/translations";

interface ConsentProviderProps {
  readonly children: React.ReactNode;
  readonly locale: string;
}

export const ConsentProvider = async ({
  children,
  locale,
}: ConsentProviderProps) => {
  const { t } = await getTranslation({ ns: "common", locale });
  const consentType = (key: AllConsentNames) => ({
    title: t(`consent.types.${key}.title`),
    description: t(`consent.types.${key}.description`),
  });

  return (
    <ConsentRoot
      state={resolveConsent({ language: locale })}
      options={{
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
              cookieBanner: {
                title: t("consent.banner.title"),
                description: t("consent.banner.description"),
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
        streamBanner: false,
      }}
    >
      {children}
      {/* The banner/dialog mount client-only: c15t renders a divergent
          tree server-side and triggered a full-document hydration mismatch
          (React #418) on every page. */}
      <ClientOnly>
        <ConsentBanner
          hideBranding
          legalLinks={["privacyPolicy", "cookiePolicy"]}
          layout={["customize", ["reject", "accept"]]}
        />
        <ConsentDialog
          hideBranding
          legalLinks={["privacyPolicy", "cookiePolicy"]}
        />
      </ClientOnly>
    </ConsentRoot>
  );
};
