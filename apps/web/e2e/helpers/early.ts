import { EventEmitter, once } from "node:events";

import type { Page } from "@playwright/test";

/** Shows the server's page and holds its scripts until `release` is called. */
export const openBeforeScripts = async (page: Page, path: string) => {
  const scripts = new EventEmitter();
  const released = once(scripts, "release");
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await released;
    await route.continue();
  });
  await page.goto(path, { waitUntil: "commit" });
  return () => scripts.emit("release");
};
