import { expect, type Page } from "@playwright/test";

export class PopupPage {
  constructor(
    private readonly page: Page,
    private readonly extensionId: string,
  ) {}

  main() {
    return this.page.getByRole("main");
  }

  async open() {
    await this.page.goto(`chrome-extension://${this.extensionId}/popup.html`);
    await this.page.waitForLoadState("domcontentloaded");
  }

  /** The card CTA carries the distinct "Sign in to SWAY" accessible name;
   * the header also renders a plain "Sign in" icon link. */
  signInLink() {
    return this.page.getByRole("link", { name: "Sign in to SWAY" });
  }

  /** The session gate must resolve into either shell state. */
  async waitForGate() {
    await expect(this.signInLink().or(this.openSidePanelButton())).toBeVisible({
      timeout: 15_000,
    });
  }

  openSidePanelButton() {
    return this.main().getByRole("button", { name: "Open side panel" });
  }
}
