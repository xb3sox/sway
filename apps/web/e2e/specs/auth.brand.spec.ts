import { expect, test } from "@playwright/test";

import type { Page } from "@playwright/test";

/** Visible elements filled with the "not sent yet" color. */
const peachText = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--draft)";
    document.body.append(probe);
    const peach = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((element) => element.offsetWidth > 0)
      .filter((element) => getComputedStyle(element).backgroundColor === peach)
      .map((element) => element.innerText.trim());
  });

const SAMPLE = {
  en: { path: "", label: "Sample", state: "Draft, not sent" },
  es: { path: "/es", label: "Ejemplo", state: "Borrador, sin enviar" },
  ar: { path: "/ar", label: "مثال", state: "مسودة، لم تُرسل" },
} as const;

for (const [locale, { path, label, state }] of Object.entries(SAMPLE)) {
  test(`sign-in shows one peach thing, a labelled sample (${locale})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${path}/auth/login`);
    const sample = page.locator("aside figure");
    await expect(sample.getByText(label, { exact: true })).toBeVisible();
    await expect(sample.getByText(state, { exact: true })).toBeVisible();
    const draft = await sample.locator("[data-sample=draft]").innerText();
    expect(await peachText(page)).toEqual([draft.trim()]);
  });
}

const TOO_SHORT = {
  en: { path: "", message: "Use at least 8 characters." },
  es: { path: "/es", message: "Usa al menos 8 caracteres." },
  ar: { path: "/ar", message: "استخدم 8 أحرف على الأقل." },
} as const;

for (const [locale, { path, message }] of Object.entries(TOO_SHORT)) {
  for (const form of ["login", "register", "password/update?token=x"]) {
    test(`a short password is explained on ${form} (${locale})`, async ({
      page,
    }) => {
      await page.goto(`${path}/auth/${form}`);
      const password = page.locator("input[autocomplete*=password]");
      await expect(async () => {
        const email = page.locator("main input[type=email]");
        if (await email.count()) await email.fill("test@example.test");
        await password.fill("short");
        await password.press("Enter");
        await expect(page.locator("[data-slot=field-error]")).toHaveText(
          message,
          { timeout: 2_000 },
        );
      }).toPass({ timeout: 30_000 });
    });
  }
}
