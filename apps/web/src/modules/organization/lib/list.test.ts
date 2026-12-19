import { describe, expect, it, vi } from "vitest";

vi.mock("~/lib/auth/client", () => ({
  authClient: { organization: { list: vi.fn<() => void>() } },
}));

import { organizationListQuery } from "./list";

describe("organizationListQuery", () => {
  it("is disabled for guests", () => {
    expect(organizationListQuery(undefined).enabled).toBe(false);
  });
  it("is enabled and keyed per user for a session", () => {
    const q = organizationListQuery("u1");
    expect(q.enabled).toBe(true);
    expect(q.queryKey).toEqual(["organization", "list", "u1"]);
  });
});
