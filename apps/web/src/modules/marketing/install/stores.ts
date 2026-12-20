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
