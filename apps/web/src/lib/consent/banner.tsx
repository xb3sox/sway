"use client";

import { useLayoutEffect, useRef } from "react";

import { makeRoomForBanner, useRestoredPlace } from "./banner-room";
import {
  pressBanner,
  readSavedConsent,
  setBannerState,
  useBannerState,
} from "./banner-store";

import type { BannerAction } from "./banner-store";

interface ConsentBannerProps {
  readonly title: string;
  readonly description: string;
  readonly links: readonly { readonly href: string; readonly label: string }[];
  readonly actions: Readonly<Record<BannerAction, string>>;
}

/**
 * The cookie banner, in the page's HTML so it shows with the first paint.
 * `data-consent-banner` on the root element shows it: the script behind it
 * (early-banner.ts) sets that on a first visit, and from then on c15t says if
 * it is open and records every press (`providers/consent-root.tsx`).
 */
export const ConsentBanner = ({
  title,
  description,
  links,
  actions,
}: ConsentBannerProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const { isOpen } = useBannerState();

  // Takes over from the script, with what the visitor pressed meanwhile.
  useLayoutEffect(() => {
    const banner = ref.current;
    if (!banner) return;
    delete banner.dataset.early;
    if (document.documentElement.hasAttribute("data-consent-banner"))
      setBannerState({ isOpen: true });
    const action = toAction(banner.dataset.pressed);
    const savedBefore = banner.dataset.savedBefore ?? "";
    delete banner.dataset.pressed;
    delete banner.dataset.savedBefore;
    if (action) pressBanner(action, savedBefore);
  }, []);

  useLayoutEffect(
    () => (isOpen && ref.current ? makeRoomForBanner(ref.current) : undefined),
    [isOpen],
  );

  useRestoredPlace();

  const button = (action: BannerAction) => (
    <button
      type="button"
      data-action={action}
      data-testid={`consent-banner-${action}-button`}
      onClick={() => pressBanner(action, readSavedConsent())}
      className={BUTTON}
    >
      {actions[action]}
    </button>
  );

  // Closed, it leaves the page's "skip to content" link first again.
  if (isOpen === false) return null;

  return (
    <div
      ref={ref}
      data-testid="consent-banner-root"
      data-nosnippet
      suppressHydrationWarning
      // Over the page, under an open dialog or menu (z-50).
      className="fixed inset-x-0 bottom-0 z-45 hidden in-data-consent-banner:block"
    >
      <div
        role="region"
        aria-label={title}
        tabIndex={-1}
        data-testid="consent-banner-card"
        // On a short or zoomed screen the page keeps at least half.
        className="bg-background flex max-h-[50dvh] flex-col gap-2.5 overflow-y-auto overscroll-contain border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] outline-none md:flex-row md:items-center md:justify-center md:gap-8 md:px-8"
      >
        <div className="md:shrink md:grow-0 md:basis-176">
          <h2
            data-testid="consent-banner-title"
            className="text-sm leading-5 font-bold"
          >
            {title}
          </h2>
          <p
            data-testid="consent-banner-description"
            className="text-muted-foreground mt-0.5 text-[0.8125rem] leading-4.5"
          >
            {description}
            {links.map(({ href, label }, index) => (
              <span key={href}>
                {" "}
                <a
                  href={href}
                  className="text-primary focus-visible:ring-ring rounded-xs underline outline-none hover:no-underline focus-visible:ring-2"
                >
                  {label}
                </a>
                {index < links.length - 1 && ","}
              </span>
            ))}
          </p>
        </div>
        {/* One row, two when the words do not fit. */}
        <div
          data-testid="consent-banner-footer"
          className="flex flex-wrap gap-2 max-[20rem]:flex-col md:flex-none md:flex-nowrap"
        >
          <div className={BUTTONS}>{button("customize")}</div>
          <div className={BUTTONS}>
            {button("reject")}
            {button("accept")}
          </div>
        </div>
      </div>
    </div>
  );
};

/** All three look the same, so declining is as easy as accepting. */
const BUTTON =
  "bg-background border-input text-foreground hover:bg-accent focus-visible:ring-ring min-h-11 cursor-pointer touch-manipulation rounded-full border px-2.5 py-2 text-[0.8125rem] leading-tight font-medium wrap-anywhere transition-colors outline-none focus-visible:ring-2 active:scale-[0.97] md:px-4";
const BUTTONS =
  "grid flex-auto auto-cols-fr grid-flow-col gap-2 max-[20rem]:auto-rows-fr max-[20rem]:grid-flow-row";

const ACTIONS: readonly BannerAction[] = ["accept", "reject", "customize"];
const toAction = (value: string | undefined) =>
  ACTIONS.find((action) => action === value);
