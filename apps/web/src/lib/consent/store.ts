import { useSyncExternalStore } from "react";

/**
 * What the page needs from consent before the c15t runtime arrives.
 * c15t mounts after first paint (`lib/providers/consent-root.tsx`) and
 * writes here; until then measurement stays off.
 */
interface ConsentState {
  readonly measurement: boolean;
  readonly openDialog: (() => void) | null;
}

const INITIAL: ConsentState = { measurement: false, openDialog: null };

let state = INITIAL;
const listeners = new Set<() => void>();

export const setConsentState = (next: ConsentState) => {
  if (
    next.measurement === state.measurement &&
    next.openDialog === state.openDialog
  ) {
    return;
  }
  state = next;
  for (const listener of listeners) listener();
};

export const getConsentState = () => state;

export const subscribeConsent = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useConsentState = () =>
  useSyncExternalStore(subscribeConsent, getConsentState, () => INITIAL);

export const useMeasurementConsent = () => useConsentState().measurement;
