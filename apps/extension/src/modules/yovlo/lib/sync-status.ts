import { useSyncExternalStore } from "react";

/** The account whose last upload or delete failed, or null. */
let failedFor: string | null = null;
const listeners = new Set<() => void>();
const retries = new Set<() => void>();

const watch = (set: Set<() => void>, cb: () => void) => {
  set.add(cb);
  return () => {
    set.delete(cb);
  };
};

const setFailedFor = (next: string | null) => {
  if (next === failedFor) return;
  failedFor = next;
  for (const listener of listeners) listener();
};

/** Cloud sync's last outcome, shared by the panel's sync and Account screen. */
export const syncStatus = {
  get: () => failedFor,
  subscribe: (cb: () => void) => watch(listeners, cb),
  fail: (userId: string | null) => setFailedFor(userId),
  ok: () => setFailedFor(null),
  /** Runs the pending sync step again (Retry on the Account screen). */
  retry: () => {
    for (const cb of retries) cb();
  },
  onRetry: (cb: () => void) => watch(retries, cb),
};

/** The last sync for this account failed. */
export const useSyncFailed = (userId: string | null) => {
  const failed = useSyncExternalStore(syncStatus.subscribe, syncStatus.get);
  return failed !== null && failed === userId;
};
