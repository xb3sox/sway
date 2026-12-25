import { Hono } from "hono";
import { describe, expect, it } from "vitest";

import { getTrustedOrigins } from "@workspace/auth";

import { originGuards } from "./origins";

const API = "https://api.example.com";
const YOVLO_ID = "abcdefghijklmnopabcdefghijklmnop";
const BETA_ID = "aaaabbbbccccddddeeeeffffgggghhhh";
const OTHER_ID = "ponmlkjihgfedcbaponmlkjihgfedcba";

const createApp = () =>
  new Hono()
    .use(
      ...originGuards(
        getTrustedOrigins({
          NODE_ENV: "production",
          CHROME_EXTENSION_ID: `${YOVLO_ID},${BETA_ID}`,
        }),
      ),
    )
    .post("/api/test", (c) => c.text("ok"))
    .delete("/api/test", (c) => c.text("ok"));

/** What the panel sends to delete synced data: no body, no content type. */
const bodylessDelete = (origin: string) =>
  createApp().request(`${API}/api/test`, {
    method: "DELETE",
    headers: { Origin: origin, "Sec-Fetch-Site": "none" },
  });

const post = (origin: string) =>
  createApp().request(`${API}/api/test`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "text/plain" },
    body: "x",
  });

describe("originGuards", () => {
  it("allows the YOVLO extension through CORS and CSRF", async () => {
    const res = await post(`chrome-extension://${YOVLO_ID}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      `chrome-extension://${YOVLO_ID}`,
    );
  });

  it("rejects another extension in CORS and CSRF", async () => {
    const res = await post(`chrome-extension://${OTHER_ID}`);
    expect(res.status).toBe(403);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("does not echo another extension on preflight", async () => {
    const res = await createApp().request(`${API}/api/test`, {
      method: "OPTIONS",
      headers: {
        Origin: `chrome-extension://${OTHER_ID}`,
        "Access-Control-Request-Method": "POST",
      },
    });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it.each([
    ["store", YOVLO_ID],
    ["beta", BETA_ID],
  ])("allows a delete without a body from the %s build", async (_build, id) => {
    const res = await bodylessDelete(`chrome-extension://${id}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      `chrome-extension://${id}`,
    );
  });

  it.each([
    ["an unknown extension", `chrome-extension://${OTHER_ID}`],
    ["an ID that only starts like ours", `chrome-extension://${YOVLO_ID}a`],
    ["the bare extension scheme", "chrome-extension://"],
    ["another site", "https://evil.example"],
  ])("rejects a delete without a body from %s", async (_name, origin) => {
    const res = await bodylessDelete(origin);
    expect(res.status).toBe(403);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("lets the extension name the account a sync is meant for", async () => {
    const res = await createApp().request(`${API}/api/test`, {
      method: "OPTIONS",
      headers: {
        Origin: `chrome-extension://${YOVLO_ID}`,
        "Access-Control-Request-Method": "DELETE",
        "Access-Control-Request-Headers": "x-yovlo-account",
      },
    });
    expect(
      res.headers.get("Access-Control-Allow-Headers")?.toLowerCase(),
    ).toContain("x-yovlo-account");
  });

  it("allows the deployment's own origin", async () => {
    const res = await post(API);
    expect(res.status).toBe(200);
  });
});
