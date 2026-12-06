import { useSyncExternalStore } from "react";

let failed = false;
const listeners = new Set<() => void>();
const retries = new Set<() => void>();

const watch = (set: Set<() => void>, cb: () => void) => {
  set.add(cb);
  return () => {
    set.delete(cb);
  };
};

const setFailed = (next: boolean) => {
  if (next === failed) return;
  failed = next;
  for (const listener of listeners) listener();
};

/** Cloud sync's last outcome, shared by the panel's sync and Account screen. */
export const syncStatus = {
  /** The last upload or delete failed. */
  get: () => failed,
  subscribe: (cb: () => void) => watch(listeners, cb),
  fail: () => setFailed(true),
  ok: () => setFailed(false),
  /** Runs the pending sync step again (Retry on the Account screen). */
  retry: () => {
    for (const cb of retries) cb();
  },
  onRetry: (cb: () => void) => watch(retries, cb),
};

export const useSyncFailed = () =>
  useSyncExternalStore(syncStatus.subscribe, syncStatus.get);
