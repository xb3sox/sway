import * as z from "zod";

/**
 * Store listing URL from the env. Empty (as in `.env.example`) means unset;
 * anything else must be an https URL.
 */
export const storeUrlSchema = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.url({ protocol: /^https$/ }).optional(),
);

export const stores = ["chrome", "edge"] as const;

export type Store = (typeof stores)[number];

export interface StoreLink {
  store: Store;
  href: string;
}

export const getStoreLinks = (
  urls: Partial<Record<Store, string>>,
): StoreLink[] =>
  stores.flatMap((store) => {
    const href = urls[store];
    return href ? [{ store, href }] : [];
  });
