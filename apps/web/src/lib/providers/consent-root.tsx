"use client";

import {
  ConsentDialog,
  ConsentRoot,
  useActiveUI,
  useConsent,
  useHasConsentPreferences,
  useSnapshot,
} from "@c15t/nextjs";
import {
  useConsentDialogTrigger,
  useHeadlessConsentUI,
} from "@c15t/nextjs/headless";
import { useEffect } from "react";
// Loaded with this lazy chunk, not the render-blocking global CSS.
import "@c15t/nextjs/styles.css";

import {
  getBannerState,
  isOutdatedPress,
  readSavedConsent,
  setBannerState,
  useBannerState,
} from "~/lib/consent/banner-store";
import { setConsentState } from "~/lib/consent/store";

type ConsentRootProps = Omit<
  React.ComponentProps<typeof ConsentRoot>,
  "children"
>;

/** The c15t runtime, loaded after first paint by `ConsentLazy`. */
const ConsentRuntime = (props: ConsentRootProps) => (
  <ConsentRoot {...props}>
    <ConsentBridge />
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
  const { performAction } = useHeadlessConsentUI();
  const activeUI = useActiveUI();
  const { policyPending } = useSnapshot();
  const { pressed } = useBannerState();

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

  // The banner is on the page already (lib/consent/banner.tsx). Once c15t
  // knows its rules it records what was pressed, and says if the banner is due.
  useEffect(() => {
    if (!hasPreferences || policyPending) return;
    if (pressed) {
      const isOutdated = isOutdatedPress(getBannerState(), readSavedConsent());
      setBannerState({ pressed: null });
      if (!isOutdated) void performAction(pressed);
    } else if (activeUI !== "dialog") {
      setBannerState({ isOpen: activeUI === "banner" });
    }
  }, [hasPreferences, policyPending, pressed, performAction, activeUI]);

  return null;
};
