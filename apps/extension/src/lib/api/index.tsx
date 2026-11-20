import { hc } from "hono/client";

import { Platform } from "@workspace/shared/constants";

import { appConfig } from "~/config/app";

import type { AppRouter } from "@workspace/api";

export const getBaseUrl = () => {
  return appConfig.url;
};

export const { api } = hc<AppRouter>(getBaseUrl(), {
  headers: {
    "x-client-platform": Platform.EXTENSION,
  },
  // Extension pages are a different origin than the API, so the shared
  // session cookie is only attached with explicit credentials inclusion
  // (granted by the manifest's host_permissions for the app URL).
  init: {
    credentials: "include",
  },
});
