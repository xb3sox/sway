import { useSyncExternalStore } from "react";

export type BannerAction = "accept" | "reject" | "customize";

/** What the banner (first load) and c15t (later) tell each other. */
interface BannerState {
  /** `null` until the script or c15t says so. */
  readonly isOpen: boolean | null;
  /** The visitor's press, until c15t records it. */
  readonly pressed: BannerAction | null;
  /** The c15t cookie at that press. */
  readonly savedBefore: string;
}

const INITIAL: BannerState = { isOpen: null, pressed: null, savedBefore: "" };

let state = INITIAL;
const listeners = new Set<() => void>();

export const setBannerState = (next: Partial<BannerState>) => {
  const { isOpen, pressed, savedBefore } = { ...state, ...next };
  if (
    isOpen === state.isOpen &&
    pressed === state.pressed &&
    savedBefore === state.savedBefore
  )
    return;
  state = { isOpen, pressed, savedBefore };
  for (const listener of listeners) listener();
};

export const getBannerState = () => state;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useBannerState = () =>
  useSyncExternalStore(subscribe, getBannerState, () => INITIAL);

/** Accept and Reject close the banner at once; Customize opens the dialog. */
export const pressBanner = (pressed: BannerAction, savedBefore: string) =>
  setBannerState(
    pressed === "customize"
      ? { pressed, savedBefore }
      : { isOpen: false, pressed, savedBefore },
  );

/** The c15t cookie as it is, usable or not; empty without one. */
export const readSavedConsent = (cookies = document.cookie) =>
  /(?:^|; )c15t=([^;]*)/.exec(cookies)?.[1] ?? "";

/**
 * A press waits for c15t. If the cookie changed meanwhile, another tab saved
 * a newer choice, and that one stays.
 */
export const isOutdatedPress = (
  { pressed, savedBefore }: BannerState,
  saved: string,
) => pressed !== null && pressed !== "customize" && saved !== savedBefore;
