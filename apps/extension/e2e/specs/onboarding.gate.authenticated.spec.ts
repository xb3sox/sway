import { expect } from "@playwright/test";

import { webBaseUrl } from "../constants";
import { test } from "../fixtures/extension";

// A seed user that never completed SWAY onboarding — covers the first-run
// gate: no crash, onboarding renders, completing it lands on Today.
const FRESH_USER = {
  email: "me+user@turbostarter.dev",
  password: "Pa$$w0rd",
};

test("a signed-in user without preferences gets onboarding", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`${webBaseUrl}/auth/login`);
  await page
    .getByRole("button", { name: "Accept All" })
    .click({ timeout: 3_000 })
    .catch(() => {});
  await page.getByRole("textbox", { name: "Email" }).fill(FRESH_USER.email);
  await page
    .getByRole("textbox", { name: "Password" })
    .fill(FRESH_USER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/dashboard/, { timeout: 15_000 });
  await page.close();

  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await panel.waitForLoadState("domcontentloaded");

  // Onboarding must render (wrapped in the shell provider, no crash). The
  // CardTitle renders a div, not a heading role.
  await expect(panel.getByText("First, the basics").first()).toBeVisible({
    timeout: 20_000,
  });

  // Complete onboarding through the shared session, then the gate flips to
  // the app (Today) after the preferences query refetches.
  const status = await panel.evaluate(async () => {
    const response = await fetch("http://localhost:3000/api/sway/onboarding", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        datingGoal: "long_term",
        seeking: "everyone",
        languages: ["en"],
        boundaries: [],
        automationMode: "ask",
        voice: {
          tone: "warm",
          formality: "casual",
          humor: "light",
          emojiUse: "occasional",
        },
      }),
    });

    return response.status;
  });
  expect(status).toBe(200);

  await panel.reload();
  await expect(panel.getByRole("heading", { name: "Today" })).toBeVisible({
    timeout: 20_000,
  });
  await panel.close();
});
