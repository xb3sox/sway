import { beforeEach, describe, expect, it, vi } from "vitest";

import { syncStatus } from "./sync-status";

describe("syncStatus", () => {
  beforeEach(() => syncStatus.ok());

  it("flags a failed sync and clears it on the next success", () => {
    const seen: (string | null)[] = [];
    const stop = syncStatus.subscribe(() => seen.push(syncStatus.get()));
    syncStatus.fail("a");
    expect(syncStatus.get()).toBe("a");
    syncStatus.ok();
    expect(syncStatus.get()).toBeNull();
    stop();
    expect(seen).toEqual(["a", null]);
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
