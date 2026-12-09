/**
 * AI provider keys live in the extension's own IndexedDB, not in
 * chrome.storage: the panel and the background can read it, the Tinder tab's
 * content script cannot (it sees tinder.com's IndexedDB instead).
 */
const DB = "yovlo-secrets";
const STORE = "keys";
const PROVIDERS = "providers";
/** Custom/LM Studio server URLs the panel saved (where keys may go). */
const URLS = "urls";

/** Extension pages and the service worker; never the Tinder tab. */
export const isTrusted = () =>
  typeof location !== "undefined" && location.protocol === "chrome-extension:";

const openDb = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.addEventListener("upgradeneeded", () =>
      request.result.createObjectStore(STORE),
    );
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });

const run = async <T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> => {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.addEventListener("complete", () => {
      db.close();
      resolve(request.result);
    });
    const fail = () => {
      db.close();
      reject(tx.error ?? new Error("secrets: transaction failed"));
    };
    tx.addEventListener("error", fail);
    tx.addEventListener("abort", fail);
  });
};

const isKeyMap = (value: unknown): value is Record<string, string> =>
  typeof value === "object" &&
  value !== null &&
  Object.values(value).every((v) => typeof v === "string");

/** Provider id → API key. Empty outside trusted contexts. */
export const getKeys = async (): Promise<Record<string, string>> => {
  if (!isTrusted()) return {};
  const value: unknown = await run("readonly", (s) => s.get(PROVIDERS));
  return isKeyMap(value) ? value : {};
};

/** Replaces the whole key map (removed providers lose their key). */
export const setKeys = async (keys: Record<string, string>) => {
  if (!isTrusted()) return;
  const kept = Object.fromEntries(Object.entries(keys).filter(([, k]) => k));
  await run("readwrite", (s) => s.put(kept, PROVIDERS));
};

export const clearKeys = async () => {
  if (!isTrusted()) return;
  await run("readwrite", (s) => s.delete(PROVIDERS));
  // Empty, not gone: a missing map means "adopt chrome.storage's" (upgrade only).
  await run("readwrite", (s) => s.put({}, URLS));
};

/** Provider id → server URL, or null before the panel ever saved one. */
export const getUrls = async (): Promise<Record<string, string> | null> => {
  if (!isTrusted()) return null;
  const value: unknown = await run("readonly", (s) => s.get(URLS));
  return isKeyMap(value) ? value : null;
};

/** Replaces the whole URL map (only extension pages can). */
export const setUrls = async (urls: Record<string, string>) => {
  if (!isTrusted()) return;
  await run("readwrite", (s) => s.put(urls, URLS));
};
