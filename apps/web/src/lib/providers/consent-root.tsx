"use client";

import {
  ConsentBanner,
  ConsentDialog,
  ConsentRoot,
  useActiveUI,
  useConsent,
  useHasConsentPreferences,
} from "@c15t/nextjs";
import { useConsentDialogTrigger } from "@c15t/nextjs/headless";
import { useEffect } from "react";
// Loaded with this lazy chunk, not the render-blocking global CSS.
import "@c15t/nextjs/styles.css";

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
  const isBannerOpen = useActiveUI() === "banner";

  useEffect(() => {
    setConsentState({
      measurement,
      openDialog: hasPreferences ? openDialog : null,
    });
  }, [measurement, hasPreferences, openDialog]);

  // A stale instance's dialog action does nothing (e.g. after a locale switch).
  useEffect(
    () => () => setConsentState({ measurement: false, openDialog: null }),
    [],
  );

  // Lets the page reserve room so the banner never covers its main action.
  useEffect(() => {
    document.documentElement.toggleAttribute(
      "data-consent-banner",
      isBannerOpen,
    );
    return () =>
      document.documentElement.removeAttribute("data-consent-banner");
  }, [isBannerOpen]);

  return null;
};
