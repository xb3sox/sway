import { expect, test } from "@playwright/test";

import { pathsConfig } from "~/config/paths";

import { openBeforeScripts } from "../helpers/early";

const { settings } = pathsConfig.dashboard.user;

const FORMS = [
  {
    path: settings.index,
    form: "user-edit-name-form",
    field: "#user-edit-name",
    value: "Early Bird",
  },
  {
    path: settings.security,
    form: "user-edit-email-form",
    field: "#user-edit-email",
    value: "early-bird@example.com",
  },
];

for (const { path, form, field, value } of FORMS) {
  test(`${form} keeps what was typed before the page is ready`, async ({
    page,
  }) => {
    const release = await openBeforeScripts(page, path);
    const { href } = new URL(page.url());
    await page.locator(field).fill(value);
    await page.locator(field).press("Enter");
    // Password fields only come with the scripts: nothing to lose or send yet.
    await expect(page.locator("input[type='password']")).toHaveCount(0);

    release();
    await expect(
      page.locator(`button[type='submit'][form='${form}']`),
    ).toBeEnabled();
    await expect(page.locator(field)).toHaveValue(value);
    expect(page.url()).toBe(href);
  });
}
