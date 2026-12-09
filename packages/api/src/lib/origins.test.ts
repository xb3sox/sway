import { Hono } from "hono";
import { describe, expect, it } from "vitest";

import { getTrustedOrigins } from "@workspace/auth";

import { originGuards } from "./origins";

const API = "https://api.example.com";
const YOVLO_ID = "abcdefghijklmnopabcdefghijklmnop";
const OTHER_ID = "ponmlkjihgfedcbaponmlkjihgfedcba";

const createApp = () =>
  new Hono()
    .use(
      ...originGuards(
        getTrustedOrigins({
          NODE_ENV: "production",
          CHROME_EXTENSION_ID: YOVLO_ID,
        }),
      ),
    )
    .post("/api/test", (c) => c.text("ok"));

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

  it("allows the deployment's own origin", async () => {
    const res = await post(API);
    expect(res.status).toBe(200);
  });
});
