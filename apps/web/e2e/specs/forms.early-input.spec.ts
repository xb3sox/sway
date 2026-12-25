import { expect, test, type Page } from "@playwright/test";

import { pathsConfig } from "~/config/paths";

import { acceptCookies } from "../helpers/consent";
import { openBeforeScripts } from "../helpers/early";
import { LoginPage } from "../pages/login.page";

/** What a password manager does: sets the value and says so, without typing. */
const autofill = (page: Page, field: string, text: string) =>
  page.locator(field).evaluate((element, value) => {
    if (
      !(element instanceof HTMLInputElement) &&
      !(element instanceof HTMLTextAreaElement)
    )
      throw new Error("Not a text field");
    element.value = value;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }, text);

/** Enter sends a form from a one-line field; in a message it is a new line. */
const pressEnter = async (page: Page, field: string) => {
  const input = page.locator(field).and(page.locator("input"));
  if (await input.count()) await input.press("Enter");
};

/** Ways to send a form that skip the button. */
const sendWithoutButton = async (page: Page, form: string, field: string) => {
  await pressEnter(page, field);
  await page.locator(form).evaluate((element) => {
    if (element instanceof HTMLFormElement) element.requestSubmit();
  });
};

const NOTE = "Still loading.";

const FORMS = [
  {
    name: "sign-up",
    path: pathsConfig.auth.register,
    form: "#register-form",
    fields: {
      "#register-email": `early-${Date.now()}@example.com`,
      "#register-password": "N3w-Pa$$w0rd!",
    },
  },
  {
    name: "sign-in",
    path: pathsConfig.auth.login,
    form: "#password-login-form",
    fields: {
      "#password-login-email": "early@example.com",
      "#password-login-password": "N3w-Pa$$w0rd!",
    },
  },
  {
    name: "forgot password",
    path: pathsConfig.auth.forgotPassword,
    form: "#forgot-password-form",
    fields: { "#forgot-password-email": "early@example.com" },
  },
  {
    name: "new password",
    path: `${pathsConfig.auth.updatePassword}?token=early`,
    form: "#update-password-form",
    fields: { "#update-password-password": "N3w-Pa$$w0rd!" },
  },
  {
    name: "contact",
    path: pathsConfig.marketing.contact,
    form: "#contact-form",
    fields: {
      "#contact-form-name": "Early Bird",
      "#contact-form-email": "early@example.com",
      "#contact-form-message": "Typed before the page was ready",
    },
  },
  {
    name: "waitlist",
    path: pathsConfig.marketing.waitlist,
    form: "form:has(input[type='email'])",
    fields: { "input[type='email']": "early@example.com" },
  },
  {
    name: "goodbye",
    path: pathsConfig.marketing.goodbye,
    form: "form:has(#goodbye-message)",
    fields: { "#goodbye-message": "Typed before the page was ready" },
  },
];

test.describe("a form filled in before the page is ready", () => {
  for (const { name, path, form, fields } of FORMS) {
    test(`${name} keeps what was typed`, async ({ page }) => {
      const release = await openBeforeScripts(page, path);
      const submit = page.locator(`${form} button[type='submit']`);
      const { href } = new URL(page.url());

      for (const [field, value] of Object.entries(fields)) {
        await page.locator(field).fill(value);
      }
      await expect(submit).toBeDisabled();
      await pressEnter(page, Object.keys(fields)[0]!);

      release();
      await expect(submit).toBeEnabled();
      expect(page.url()).toBe(href);
      for (const [field, value] of Object.entries(fields)) {
        await expect(page.locator(field)).toHaveValue(value);
      }
    });
  }

  for (const { name, path, form, fields } of FORMS) {
    test(`${name} keeps what was filled in by itself`, async ({ page }) => {
      const release = await openBeforeScripts(page, path);
      for (const [field, value] of Object.entries(fields)) {
        await autofill(page, field, value);
      }

      release();
      await expect(page.locator(`${form} button[type='submit']`)).toBeEnabled();
      for (const [field, value] of Object.entries(fields)) {
        await expect(page.locator(field)).toHaveValue(value);
      }
    });

    test(`${name} says what to do when scripts never load`, async ({
      page,
    }) => {
      await page.route("**/_next/static/**/*.js*", (route) => route.abort());
      await page.goto(path);
      const { href } = new URL(page.url());
      const submit = page.locator(`${form} button[type='submit']`);

      await expect(submit).toBeDisabled();
      await expect(submit).toHaveAccessibleDescription(new RegExp(NOTE));
      await expect(page.locator(form).getByText(NOTE)).toBeVisible({
        timeout: 12_000,
      });

      for (const [field, value] of Object.entries(fields)) {
        await page.locator(field).fill(value);
      }
      const [first] = Object.keys(fields);
      await sendWithoutButton(page, form, first!);
      await expect(page.locator(form)).toBeVisible();
      expect(page.url()).toBe(href);

      // Some password managers send the form themselves, past every check.
      const sent = page.waitForRequest((request) =>
        request.isNavigationRequest(),
      );
      await page.locator(form).evaluate((element) => {
        if (element instanceof HTMLFormElement) element.submit();
      });
      expect((await sent).method()).toBe("POST");
      await page.waitForLoadState();
      expect(page.url()).toBe(href);
    });
  }

  test("sign-up goes through", async ({ page }) => {
    const email = `early-submit-${Date.now()}@example.com`;
    const release = await openBeforeScripts(page, pathsConfig.auth.register);
    await page.locator("#register-email").fill(email);
    await page.locator("#register-password").fill("N3w-Pa$$w0rd!");

    release();
    await acceptCookies(page);
    await page.locator("#register-form button[type='submit']").click();
    await expect(
      page.getByRole("heading", { name: "Check your inbox" }),
    ).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
  });
});

test("admin saves a name typed before the page is ready", async ({
  page,
  baseURL,
}) => {
  test.skip(
    !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname),
    "Local synthetic admin only",
  );
  const [seedName, seedHost] = (
    process.env.SEED_EMAIL ?? "me@example.com"
  ).split("@");
  const login = new LoginPage(page);
  await login.goto();
  await login.signIn(
    `${seedName}+admin@${seedHost}`,
    process.env.SEED_PASSWORD ?? "Pa$$w0rd",
  );
  await page.waitForURL(/\/dashboard/);
  await page.goto(pathsConfig.admin.users.index);
  const user = await page
    .locator(`a[href*='${pathsConfig.admin.users.index}/']`)
    .last()
    .getAttribute("href");

  const release = await openBeforeScripts(page, user!);
  const { href } = new URL(page.url());
  const name = page.locator("#admin-user-name");
  await name.fill("Early Bird");
  await name.press("Enter");
  expect(page.url()).toBe(href);

  // Answered here, so no seeded account that other tests use is renamed.
  const saved = page.waitForRequest(
    (request) =>
      request.method() !== "GET" &&
      Boolean(request.postData()?.includes("Early Bird")),
  );
  await page.route("**/api/**", (route) =>
    route.request().method() === "GET"
      ? route.fallback()
      : route.fulfill({ json: {} }),
  );
  release();
  await saved;
});

test.describe("a form with JavaScript off", () => {
  test.use({ javaScriptEnabled: false });

  for (const { name, path, form, fields } of FORMS) {
    test(`${name} says so and stays put`, async ({ page }) => {
      await page.goto(path);
      const { href } = new URL(page.url());
      await expect(
        page.getByText(NOTE).filter({ visible: true }),
      ).toBeVisible();
      // The sign-in tabs arrive through a script, so without one there is
      // only the note.
      if (path === pathsConfig.auth.login) {
        await expect(page.locator(form)).toBeHidden();
        return;
      }

      await expect(
        page.locator(`${form} button[type='submit']`),
      ).toBeDisabled();
      for (const [field, value] of Object.entries(fields)) {
        await page.locator(field).fill(value);
      }
      await pressEnter(page, Object.keys(fields)[0]!);
      expect(page.url()).toBe(href);
    });
  }
});
