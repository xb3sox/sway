import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ping: vi.fn<() => Promise<void>>(),
}));

vi.mock("../queries", () => ({ pingDatabase: mocks.ping }));

const { statusRouter } = await import("../router");

const app = new Hono().route("/status", statusRouter);

describe("status router", () => {
  beforeEach(() => {
    mocks.ping.mockReset().mockResolvedValue();
  });

  it("answers a plain up when the database responds", async () => {
    const response = await app.request("/status");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("answers a plain down without error details", async () => {
    mocks.ping.mockRejectedValue(new Error("connect ECONNREFUSED 10.0.0.5"));
    const response = await app.request("/status");
    expect(response.status).toBe(503);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ status: "down" });
    expect(text).not.toContain("10.0.0.5");
  });

  it("does not serve the old metrics dashboard", async () => {
    for (const path of [
      "/status/api/metrics",
      "/status/dashboard",
      "/status/api",
    ]) {
      expect((await app.request(path)).status).toBe(404);
    }
  });

  it("never exposes process details", async () => {
    const text = await (await app.request("/status")).text();
    for (const leak of [String(process.pid), process.version, "memory"]) {
      expect(text).not.toContain(leak);
    }
  });
});
