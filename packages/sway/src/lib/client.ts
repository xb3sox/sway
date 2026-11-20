import { hc } from "hono/client";

import type { AppRouter } from "@workspace/api";

/**
 * SWAY screens run in two shells (web dashboard, extension side panel), and
 * each shell builds its own hono client (platform header, credentials mode).
 * The screens therefore fetch through an injected client instead of importing
 * one — the active shell calls `setSwayApiClient` before rendering any screen.
 * hc<AppRouter> proxies paths from the root, so the shell passes its
 * destructured `.api` client (the `api` in `const { api } = hc(...)`) — i.e.
 * exactly the value `~/lib/api/client` exports.
 */
export type SwayApiClient = ReturnType<typeof hc<AppRouter>>["api"];

let client: SwayApiClient | null = null;

export const setSwayApiClient = (next: SwayApiClient) => {
  client = next;
};

export const getSwayApiClient = () => {
  if (!client) {
    throw new Error(
      "SWAY API client is not configured. Call setSwayApiClient(api) in the app shell before rendering SWAY screens.",
    );
  }

  return client;
};
