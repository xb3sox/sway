import { ConsentBanner, ConsentDialog, ConsentRoot } from "@c15t/nextjs";
import { resolveConsent } from "@c15t/nextjs/server";

import { ClientOnly } from "~/modules/common/client-only";

interface ConsentProviderProps {
  readonly children: React.ReactNode;
  readonly locale: string;
}

export const ConsentProvider = async ({
  children,
  locale,
}: ConsentProviderProps) => {
  return (
    <ConsentRoot
      state={resolveConsent({ language: locale })}
      options={{
        i18n: {
          locale,
          detectBrowserLanguage: false,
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
