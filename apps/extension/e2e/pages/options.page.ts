import { expect, type Page } from "@playwright/test";

import { e2eUser } from "../constants";

export class OptionsPage {
  constructor(
    private readonly page: Page,
    private readonly extensionId: string,
  ) {}

  main() {
    return this.page.getByRole("main");
  }

  async open() {
    await this.page.goto(`chrome-extension://${this.extensionId}/options.html`);
    await this.page.waitForLoadState("domcontentloaded");
  }

  async waitForReady() {
    const main = this.main();

    await expect(main).toBeVisible();
    await expect(main.getByRole("heading", { name: "YOVLO" })).toBeVisible({
      timeout: 15_000,
    });
  }

  signInLink() {
    // Header icon and the account card both link to sign-in.
    return this.page.getByRole("link", { name: "Sign in" }).first();
  }

  userMenu() {
    return this.page.getByRole("button", { name: e2eUser.name });
  }
}
