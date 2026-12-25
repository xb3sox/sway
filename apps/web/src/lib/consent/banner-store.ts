import { useSyncExternalStore } from "react";

export type BannerAction = "accept" | "reject" | "customize";

/** What the banner (first load) and c15t (later) tell each other. */
interface BannerState {
  /** `null` until the script or c15t says so. */
  readonly isOpen: boolean | null;
  /** The visitor's press, until c15t records it. */
  readonly pressed: BannerAction | null;
}

const INITIAL: BannerState = { isOpen: null, pressed: null };

let state = INITIAL;
const listeners = new Set<() => void>();

export const setBannerState = (next: Partial<BannerState>) => {
  const { isOpen, pressed } = { ...state, ...next };
  if (isOpen === state.isOpen && pressed === state.pressed) return;
  state = { isOpen, pressed };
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
export const pressBanner = (pressed: BannerAction) =>
  setBannerState(
    pressed === "customize" ? { pressed } : { isOpen: false, pressed },
  );
