import type { Guarded } from "./storage";

/**
 * In-memory stand-in for secrets.ts in tests (vitest has no IndexedDB):
 * `vi.mock("./secrets", () => import("./secrets.fake"))`. `fakeSecrets.trusted`
 * switches between an extension page (default) and the Tinder tab.
 */
export const fakeSecrets = {
  trusted: true,
  keys: {} as Record<string, string>,
  urls: null as Record<string, string> | null,
  guarded: null as Guarded | null,
};

export const resetFakeSecrets = () => {
  fakeSecrets.trusted = true;
  fakeSecrets.keys = {};
  fakeSecrets.urls = null;
  fakeSecrets.guarded = null;
};

export const isTrusted = () => fakeSecrets.trusted;

export const getKeys = () =>
  Promise.resolve(fakeSecrets.trusted ? { ...fakeSecrets.keys } : {});

export const setKeys = (keys: Record<string, string>) => {
  if (fakeSecrets.trusted)
    fakeSecrets.keys = Object.fromEntries(
      Object.entries(keys).filter(([, k]) => k),
    );
  return Promise.resolve();
};

export const clearKeys = () => {
  if (fakeSecrets.trusted) {
    fakeSecrets.keys = {};
    fakeSecrets.urls = {};
  }
  return Promise.resolve();
};

export const getUrls = () =>
  Promise.resolve(
    fakeSecrets.trusted && fakeSecrets.urls ? { ...fakeSecrets.urls } : null,
  );

export const setUrls = (urls: Record<string, string>) => {
  if (fakeSecrets.trusted) fakeSecrets.urls = { ...urls };
  return Promise.resolve();
};

export const getGuarded = () =>
  Promise.resolve(
    fakeSecrets.trusted && fakeSecrets.guarded
      ? structuredClone(fakeSecrets.guarded)
      : null,
  );

export const setGuarded = (value: Guarded) => {
  if (fakeSecrets.trusted) fakeSecrets.guarded = structuredClone(value);
  return Promise.resolve();
};
