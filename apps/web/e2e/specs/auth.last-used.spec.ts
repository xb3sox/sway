import { expect, test, type Route } from "@playwright/test";

import { pathsConfig } from "~/config/paths";

import { installConsentBannerHandler } from "../helpers/consent";

for (const method of ["email", "google", "passkey"]) {
  test(`a returning person can type at once (${method})`, async ({
    page,
    context,
    baseURL,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (/#418|hydrat/i.test(message.text())) errors.push(message.text());
    });

    await installConsentBannerHandler(page);
    await context.addCookies([
      {
        name: "better-auth.last_used_login_method",
        value: method,
        url: baseURL ?? "",
      },
    ]);

    // Slow scripts: the person is faster than the page.
    const held: Route[] = [];
    let hasTyped = false;
    await page.route("**/_next/static/**/*.js*", async (route) => {
      if (hasTyped) await route.continue();
      else held.push(route);
    });

    await page.goto(pathsConfig.auth.login, { waitUntil: "commit" });
    const email = page.locator("#password-login-email");
    await email.fill("early@example.com");
    hasTyped = true;
    await Promise.all(held.map((route) => route.continue()));

    await expect(page.getByText("Last used")).toBeVisible();
    await expect(email).toHaveValue("early@example.com");
    expect(errors).toEqual([]);
  });
}
