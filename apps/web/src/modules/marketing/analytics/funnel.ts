import { track } from "@workspace/analytics-web";
import { config } from "@workspace/i18n";

import { stores } from "~/modules/marketing/install/stores";

/**
 * Landing-page funnel events (sent only with measurement consent). Store,
 * campaign tags and locale only: never anything a visitor typed.
 * Funnel and queries: apps/extension/METRICS.md.
 */
export const FunnelEvent = {
  LANDING_VIEW: "landing_view",
  INSTALL_CLICK: "install_click",
} as const;

export type FunnelEvent = (typeof FunnelEvent)[keyof typeof FunnelEvent];

export type FunnelData = Partial<Record<string, string>>;

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;

/** A campaign tag we set ourselves: a short lowercase slug, nothing else. */
const UTM_VALUE = /^[a-z0-9_-]{1,64}$/;

const isOneOf = <T extends string>(
  list: readonly T[],
  value: string | undefined,
): value is T => list.some((item) => item === value);

/** Keeps a known store and locale, and utm tags that are short slugs. */
export const funnelData = ({
  store,
  locale,
  search = "",
}: {
  store?: string;
  locale?: string;
  search?: string;
}): FunnelData => {
  const data: FunnelData = {};
  if (isOneOf(stores, store)) data.store = store;
  if (isOneOf(config.locales, locale)) data.locale = locale;
  const params = new URLSearchParams(search);
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.toLowerCase();
    if (value && UTM_VALUE.test(value)) data[key] = value;
  }
  return data;
};

/** Sends a funnel event only with consent; true when it was sent. */
export const trackFunnel = (
  event: FunnelEvent,
  data: FunnelData,
  consented: boolean,
) => {
  if (!consented) return false;
  track(event, data);
  return true;
};
