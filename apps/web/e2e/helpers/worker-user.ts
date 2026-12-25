import { expect, test as base } from "@playwright/test";

import { workerUser } from "../constants";

import type { APIRequestContext } from "@playwright/test";

type StorageState = Awaited<ReturnType<APIRequestContext["storageState"]>>;

/**
 * For tests that write synced data. There is one snapshot per user, so tests
 * that run at the same time need a user each, or they overwrite each other.
 */
export const test = base.extend<object, { workerState: StorageState }>({
  storageState: ({ workerState }, use) => use(workerState),
  // Signs in once per worker: the server limits how often one visitor may.
  workerState: [
    async ({ playwright }, use, { parallelIndex, workerIndex, project }) => {
      const { baseURL } = project.use;
      const request = await playwright.request.newContext({
        baseURL,
        // Each worker is its own visitor to that limit.
        extraHTTPHeaders: {
          "x-forwarded-for": `10.0.${workerIndex >> 8}.${workerIndex & 255}`,
        },
      });
      const response = await request.post("/api/auth/sign-in/email", {
        headers: { origin: baseURL ?? "" },
        data: workerUser(parallelIndex),
      });
      expect(response.status()).toBe(200);
      const state = await request.storageState();
      await request.dispose();
      await use(state);
    },
    { scope: "worker" },
  ],
});
