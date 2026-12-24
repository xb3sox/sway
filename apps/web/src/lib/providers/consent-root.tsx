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

  useEffect(
    () => (isBannerOpen ? makeRoomForBanner() : undefined),
    [isBannerOpen],
  );

  return null;
};

/**
 * The page ends where the banner starts, instead of running under
 * it: `data-consent-banner` moves the scrolling to the body (globals.css) and
 * the measured height keeps both apart, in any language or text size.
 */
const makeRoomForBanner = () => {
  const root = document.documentElement;
  const card = document.querySelector('[data-testid="consent-banner-card"]');
  if (!card) return;

  const measure = () =>
    root.style.setProperty(
      "--consent-banner-height",
      `${card.getBoundingClientRect().height}px`,
    );
  const observer = new ResizeObserver(measure);

  const offset = window.scrollY;
  measure();
  root.toggleAttribute("data-consent-banner", true);
  // Swapping the scroller must not lose the reader's place.
  document.body.scrollTo({ top: offset, behavior: "instant" });
  // Page Down, End and Space scroll what has the focus, or else the window.
  document.body.tabIndex = -1;
  if (document.activeElement === document.body) {
    document.body.focus({ preventScroll: true });
  }
  observer.observe(card, { box: "border-box" });
  document.body.addEventListener("focusin", showWholeFocus);
  // The on-screen keyboard opens after the field got its focus.
  window.addEventListener("resize", showWholeFocus);

  return () => {
    observer.disconnect();
    document.body.removeEventListener("focusin", showWholeFocus);
    window.removeEventListener("resize", showWholeFocus);
    const top = Math.max(document.body.scrollTop, window.scrollY);
    document.body.removeAttribute("tabindex");
    root.removeAttribute("data-consent-banner");
    root.style.removeProperty("--consent-banner-height");
    window.scrollTo({ top, behavior: "instant" });
  };
};

/**
 * Firefox leaves a focused control where it is when only its edge shows. Not
 * for a mouse press: moving the button under the pointer would lose the click.
 */
const showWholeFocus = () => {
  const target = document.activeElement;
  if (
    target &&
    target.matches(":focus-visible") &&
    !target.closest('[data-testid="consent-banner-root"]') &&
    target.getBoundingClientRect().bottom >
      document.body.getBoundingClientRect().bottom
  ) {
    target.scrollIntoView({ block: "nearest", behavior: "instant" });
  }
};
