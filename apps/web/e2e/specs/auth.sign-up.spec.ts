import { expect, test, type Page } from "@playwright/test";

import { pathsConfig } from "~/config/paths";

import { acceptCookies } from "../helpers/consent";
import { clearMailbox, waitForEmailHtml } from "../helpers/mailbox";

const signUp = async (page: Page, email: string) => {
  await page.locator("#register-email").fill(email);
  await page.locator("#register-password").fill("N3w-Pa$$w0rd!");
  await page.locator("#register-form button[type='submit']").click();
  await expect(
    page.getByRole("heading", { name: "Check your inbox" }),
  ).toBeVisible();
};

const expectEmail = async (email: string, subject: string) => {
  let html: string | null = null;
  await expect(async () => {
    html = await waitForEmailHtml(email, { subject });
    expect(html).toBeTruthy();
  }).toPass({ timeout: 15_000 });
  return html!;
};

test("signing up shows the same page for a new and a registered email", async ({
  page,
}) => {
  const email = `new-${Date.now()}@example.com`;
  await page.goto(pathsConfig.auth.register);
  await acceptCookies(page);

  await signUp(page, email);
  await expectEmail(email, "Confirm your email");

  await clearMailbox();
  await page.getByRole("button", { name: "Send it again" }).click();
  await expect(page.getByText("a new link is on its way")).toBeVisible();
  await expectEmail(email, "Confirm your email");

  await page.goto(pathsConfig.auth.register);
  await signUp(page, email);
  const html = await expectEmail(email, "already have an account");
  expect(html).toContain(pathsConfig.auth.forgotPassword);
});
