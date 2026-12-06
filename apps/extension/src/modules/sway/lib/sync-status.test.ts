import { beforeEach, describe, expect, it, vi } from "vitest";

import { syncStatus } from "./sync-status";

describe("syncStatus", () => {
  beforeEach(() => syncStatus.ok());

  it("flags a failed sync and clears it on the next success", () => {
    const seen: boolean[] = [];
    const stop = syncStatus.subscribe(() => seen.push(syncStatus.get()));
    syncStatus.fail();
    expect(syncStatus.get()).toBe(true);
    syncStatus.ok();
    expect(syncStatus.get()).toBe(false);
    stop();
    expect(seen).toEqual([true, false]);
  });

  it("runs the pending sync again on Retry", () => {
    const run = vi.fn<() => void>();
    const stop = syncStatus.onRetry(run);
    syncStatus.retry();
    expect(run).toHaveBeenCalledTimes(1);
    stop();
    syncStatus.retry();
    expect(run).toHaveBeenCalledTimes(1);
  });
});
