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
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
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

  useRestoredPlace();

  useEffect(
    () => (isBannerOpen ? makeRoomForBanner() : undefined),
    [isBannerOpen],
  );

  return null;
};

/**
 * The page ends where the banner starts, instead of running under it:
 * `data-consent-banner` moves the scrolling to the body (globals.css) and the
 * measured height keeps both apart, in any language or text size.
 */
const makeRoomForBanner = () => {
  const root = document.documentElement;
  const { body } = document;
  const card = document.querySelector('[data-testid="consent-banner-card"]');
  if (!card) return;

  const measure = () =>
    root.style.setProperty(
      "--consent-banner-height",
      `${card.getBoundingClientRect().height}px`,
    );
  const observer = new ResizeObserver(measure);

  // Swapping the scroller must not lose the reader's place.
  const top = window.scrollY;
  measure();
  root.toggleAttribute("data-consent-banner", true);
  body.scrollTo({ top, behavior: "instant" });
  const before = placeBeforeReload();
  if (top === 0 && before) holdPlace(before);
  // Page Down, End and Space scroll what has the focus, or else the window.
  body.tabIndex = -1;
  if (document.activeElement === body) {
    body.focus({ preventScroll: true });
  }
  observer.observe(card, { box: "border-box" });
  body.addEventListener("scroll", rememberPlace, { passive: true });
  body.addEventListener("focusin", showWholeFocus);
  // The on-screen keyboard opens after the field got its focus.
  window.addEventListener("resize", showWholeFocus);
  window.addEventListener("pagehide", savePlaces);

  return () => {
    observer.disconnect();
    body.removeEventListener("scroll", rememberPlace);
    body.removeEventListener("focusin", showWholeFocus);
    window.removeEventListener("resize", showWholeFocus);
    window.removeEventListener("pagehide", savePlaces);
    const offset = Math.max(body.scrollTop, window.scrollY);
    body.removeAttribute("tabindex");
    root.removeAttribute("data-consent-banner");
    root.style.removeProperty("--consent-banner-height");
    window.scrollTo({ top: offset, behavior: "instant" });
    // From here on the browser remembers this page's place itself.
    places.delete(historyEntry());
  };
};

/**
 * Where the body was scrolled to, for each page in the tab's history. The
 * browser only brings back the window's place on Back, Forward and a reload.
 */
const places = new Map<string, number>();
const STORAGE_PREFIX = "yovlo:scroll:";
const HOLD_MS = 1000;

const historyEntry = () =>
  ("navigation" in window && window.navigation.currentEntry?.key) ||
  window.location.href;

/** The page on screen. On Back the address changes before the page does. */
let shownPath = "";

const rememberPlace = () => {
  if (window.location.pathname !== shownPath) return;
  places.set(historyEntry(), document.body.scrollTop);
};

const savePlaces = () => {
  // The last scroll may not have had its event yet.
  rememberPlace();
  try {
    for (const [entry, top] of places)
      sessionStorage.setItem(STORAGE_PREFIX + entry, String(top));
  } catch {
    // Storage is blocked: a reload starts at the top.
  }
};

const savedPlace = (entry: string) => {
  try {
    return Number(sessionStorage.getItem(STORAGE_PREFIX + entry)) || undefined;
  } catch {
    return undefined;
  }
};

/** Zero on a new visit: only a reload or a return keeps its place. */
const placeBeforeReload = () => {
  const [visit] = performance.getEntriesByType("navigation");
  const isReturn =
    visit instanceof PerformanceNavigationTiming &&
    (visit.type === "reload" || visit.type === "back_forward");
  return (isReturn && savedPlace(historyEntry())) || 0;
};

let letGo = () => {};

/**
 * Scrolls to `top` and stays there for a moment: a page grows while it loads,
 * and the browser may try its own place. The reader's first move ends it.
 */
const holdPlace = (top: number) => {
  letGo();
  const moves = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  const end = performance.now() + HOLD_MS;
  let frame = 0;
  const hold = () => {
    const isBody = document.documentElement.hasAttribute("data-consent-banner");
    const offset = isBody ? document.body.scrollTop : window.scrollY;
    if (Math.abs(offset - top) > 1) {
      const scroller = isBody ? document.body : window;
      scroller.scrollTo({ top, behavior: "instant" });
    }
    if (performance.now() < end) frame = requestAnimationFrame(hold);
    else letGo();
  };
  letGo = () => {
    cancelAnimationFrame(frame);
    for (const move of moves) window.removeEventListener(move, letGo, true);
    letGo = () => {};
  };
  for (const move of moves) window.addEventListener(move, letGo, true);
  hold();
};

/** Back and Forward, once the page the place belongs to is on screen. */
const useRestoredPlace = () => {
  const pathname = usePathname();
  const pending = useRef<number>(null);
  // Next.js may show the other page before our listener hears of it.
  const pathBefore = useRef<string>(null);

  useEffect(() => {
    const onPopState = () => {
      letGo();
      const entry = historyEntry();
      const isOpen = document.documentElement.hasAttribute(
        "data-consent-banner",
      );
      const { pathname: path } = window.location;
      let top = places.get(entry) ?? null;
      if (isOpen) {
        top ??= savedPlace(entry) ?? null;
        // Never scrolled. On the same page it is a link to a section instead.
        if (path !== pathBefore.current) top ??= 0;
      }
      // Once it is closed, the browser takes over from this visit on.
      if (!isOpen) places.delete(entry);
      // Not on screen yet: wait for it.
      if (path !== shownPath) pending.current = top;
      else if (top !== null) holdPlace(top);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    shownPath = pathname;
    if (pending.current !== null) holdPlace(pending.current);
    pending.current = null;
    const frame = requestAnimationFrame(() => {
      pathBefore.current = pathname;
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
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
