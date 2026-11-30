import { expect, type Page } from "@playwright/test";

import { webBaseUrl } from "../constants";

const LOGIN_TABS = {
  password: "Password",
  magicLink: "Magic link",
  emailOtp: "OTP",
} as const;

export class LoginPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto(`${webBaseUrl}/auth/login`);
    await expect(this.page).toHaveURL(/\/auth\/login/);
  }

  async waitForReady() {
    // Both sign-in flows call this first. The cookie banner can mount late
    // and cover the sign-in button: decline it whenever it shows up.
    await this.page.addLocatorHandler(
      this.page.getByRole("button", { name: "Reject All" }),
      async (reject) => {
        await reject.click();
      },
    );
    await expect(
      this.page.getByRole("heading", { name: "Welcome back! 👋" }),
    ).toBeVisible();
    // Until React hydrates the form, a submit is a plain GET that never signs
    // in: wait until the form carries React's fiber (set on hydration).
    await this.page.waitForFunction(() => {
      const form = document.querySelector("#password-login-form");
      return Boolean(
        form && Object.keys(form).some((key) => key.startsWith("__reactFiber")),
      );
    });
  }

  async selectTab(tab: keyof typeof LOGIN_TABS) {
    await this.page.getByRole("tab", { name: LOGIN_TABS[tab] }).click();
  }

  async signIn(email: string, password: string) {
    await this.selectTab("password");
    await this.page.locator("#password-login-email").fill(email);
    await this.page.locator("#password-login-password").fill(password);
    await this.page
      .locator("#password-login-form button[type='submit']")
      .click();
  }

  async waitForDashboard() {
    // A dev server compiles the dashboard on first visit: allow for it.
    await expect(this.page).toHaveURL(/\/dashboard/, { timeout: 30_000 });
    await expect(
      this.page
        .getByRole("navigation", { name: "breadcrumb" })
        .getByRole("link", { name: "Home" }),
    ).toBeVisible({ timeout: 30_000 });
  }

  async requestMagicLink(email: string) {
    await this.selectTab("magicLink");
    await this.page.locator("#magic-link-login-email").fill(email);
    await this.page
      .locator("#magic-link-login-form button[type='submit']")
      .click();
    await expect(
      this.page.getByRole("heading", { name: "Success!" }),
    ).toBeVisible();
  }

  async requestEmailOtp(email: string) {
    await this.selectTab("emailOtp");
    await this.page.locator("#email-otp-login-email").fill(email);
    await this.page
      .locator("#email-otp-login-form button[type='submit']")
      .click();
    await expect(
      this.page.getByText(/We sent a 6-digit code to/),
    ).toBeVisible();
  }

  async verifyEmailOtp(otp: string) {
    const otpInput = this.page.locator('input[autocomplete="one-time-code"]');
    await otpInput.fill(otp);
  }
}
