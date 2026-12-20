"use client";

import {
  ConsentBanner,
  ConsentDialog,
  ConsentRoot,
  useConsent,
  useHasConsentPreferences,
} from "@c15t/nextjs";
import { useConsentDialogTrigger } from "@c15t/nextjs/headless";
import { useEffect } from "react";

import { setConsentState } from "~/lib/consent/store";

type ConsentRootProps = Omit<
  React.ComponentProps<typeof ConsentRoot>,
  "children"
>;

/** The c15t runtime, loaded after first paint by `ConsentLazy`. */
const ConsentRuntime = (props: ConsentRootProps) => (
  <ConsentRoot {...props}>
    <ConsentBridge />
    <ConsentBanner
      hideBranding
      legalLinks={["privacyPolicy", "cookiePolicy"]}
      layout={["customize", ["reject", "accept"]]}
    />
    <ConsentDialog
      hideBranding
      legalLinks={["privacyPolicy", "cookiePolicy"]}
    />
  </ConsentRoot>
);

export default ConsentRuntime;

const ConsentBridge = () => {
  const measurement = useConsent("measurement");
  const hasPreferences = useHasConsentPreferences();
  const { openDialog } = useConsentDialogTrigger({ showWhen: "never" });

  useEffect(() => {
    setConsentState({
      measurement,
      openDialog: hasPreferences ? openDialog : null,
    });
  }, [measurement, hasPreferences, openDialog]);

  return null;
};
