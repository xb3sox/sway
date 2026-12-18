import { describe, expect, it, vi } from "vitest";

// No network and no app env: the query options are all that is read.
vi.mock("~/lib/api/client", () => ({ api: {} }));

const { billing } = await import("./api");

describe("billing region query", () => {
  it("revalidates, so a network change cannot leave a stale price", () => {
    const options = billing.queries.region.get();
    expect(options.staleTime).toBe(0);
    expect(options.refetchOnWindowFocus).toBe(true);
    expect(options.refetchOnReconnect).toBe(true);
  });
});
