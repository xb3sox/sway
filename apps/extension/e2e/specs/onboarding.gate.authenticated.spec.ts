import { expect } from "@playwright/test";

import { e2eUser, webBaseUrl } from "../constants";
import { test } from "../fixtures/extension";
import { resetSwayPreferences } from "../helpers/reset-sway";
import { LoginPage } from "../pages/login.page";

// Covers the first-run gate: no crash, onboarding renders, completing it
// lands on Today. Uses the suite user with preferences reset first, so the
// spec is idempotent on persistent dev DBs (the later authenticated specs
// run after this one and need the user onboarded, which this completes).
const FRESH_USER = e2eUser;

test("a signed-in user without preferences gets onboarding", async ({
  context,
  extensionId,
}) => {
  resetSwayPreferences(FRESH_USER.email);

  const login = new LoginPage(await context.newPage());
  await login.goto();
  await login.signIn(FRESH_USER.email, FRESH_USER.password);
  await login.waitForDashboard();
  await login.close();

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
  const status = await panel.evaluate(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/sway/onboarding`, {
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
  }, webBaseUrl);
  expect(status).toBe(200);

  await panel.reload();
  await expect(panel.getByRole("heading", { name: "Today" })).toBeVisible({
    timeout: 20_000,
  });
  await panel.close();
});
