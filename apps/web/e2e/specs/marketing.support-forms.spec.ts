import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { pathsConfig } from "~/config/paths";

import { expectAccessible } from "../helpers/axe";
import { installConsentBannerHandler } from "../helpers/consent";
import { countEmails } from "../helpers/mailbox";
import { visitor } from "../helpers/visitor";

const COPY = {
  en: {
    path: "",
    sent: "Message sent!",
    thanks: "Thanks, we read every answer.",
    failed: "We couldn't send this. Try again, or email us at",
    tooMany: "Too many messages. Wait 10 minutes, or email us at",
    offline:
      "You're offline. Keep this page open and we'll send this when you're back, or email us later at",
    topic: "Choose a topic",
    name: "Use at least 2 characters.",
  },
  es: {
    path: "/es",
    sent: "¡Mensaje enviado!",
    thanks: "Gracias, leemos cada respuesta.",
    failed: "No pudimos enviarlo. Inténtalo otra vez o escríbenos a",
    tooMany: "Demasiados mensajes. Espera 10 minutos o escríbenos a",
    offline:
      "No tienes conexión. Deja esta página abierta y lo enviaremos cuando la recuperes, o escríbenos más tarde a",
    topic: "Elige un tema",
    name: "Usa al menos 2 caracteres.",
  },
  ar: {
    path: "/ar",
    sent: "تم إرسال الرسالة!",
    thanks: "شكراً، نقرأ كل إجابة.",
    failed: "تعذّر الإرسال. حاول مرة أخرى، أو راسلنا على",
    tooMany: "رسائل كثيرة. انتظر 10 دقائق، أو راسلنا على",
    offline:
      "أنت غير متصل بالإنترنت. أبقِ هذه الصفحة مفتوحة وسنرسل رسالتك عند عودة الاتصال، أو راسلنا لاحقًا على",
    topic: "اختر موضوعًا",
    name: "استخدم حرفين على الأقل.",
  },
} as const;

type Copy = (typeof COPY)[keyof typeof COPY];

/** Each form: how to open it, fill it in, and tell that it was sent. */
const FORMS = {
  contact: {
    route: pathsConfig.marketing.contact,
    message: "#contact-form-message",
    fill: async (page: Page, message: string) => {
      await page.locator("#contact-form-topic").click();
      await page.locator("[data-slot=select-item]").first().click();
      await page.locator("#contact-form-name").fill("Sam");
      await page.locator("#contact-form-email").fill("sam@example.com");
      await page.locator("#contact-form-message").fill(message);
    },
    expectSent: async (page: Page, copy: Copy) => {
      await expect(
        page.locator("[data-slot=toast]").getByText(copy.sent),
      ).toBeVisible();
      await expect(page.locator("#contact-form-message")).toHaveValue("");
    },
  },
  goodbye: {
    route: pathsConfig.marketing.goodbye,
    message: "#goodbye-message",
    fill: async (page: Page, message: string) => {
      await page.getByRole("radio").last().click();
      await page.locator("#goodbye-message").fill(message);
    },
    expectSent: async (page: Page, copy: Copy) => {
      // The form is gone, so what replaces it takes the focus.
      await expect(page.getByText(copy.thanks)).toBeFocused();
    },
  },
} as const;

const open = async (page: Page, copy: Copy, route: string) => {
  await installConsentBannerHandler(page);
  await page.context().setExtraHTTPHeaders(visitor());
  await page.goto(`${copy.path}${route}`);
  await page.waitForLoadState("networkidle");
  const submit = page.locator("main form button[type=submit]");
  return {
    submit,
    /** Beside the form, and announced. */
    failure: page.locator("main form [data-slot=form-error]"),
  };
};

const expectAddress = async (page: Page) =>
  expect(
    page.locator("main form [data-slot=form-error] a[href^='mailto:']"),
  ).toHaveText("privacy@yovlo.co");

/** `CONTACT_EMAIL` can be somebody's own mailbox: only the server knows it. */
for (const { route } of Object.values(FORMS)) {
  test(`${route} never tells the browser where messages go`, async ({
    page,
  }) => {
    const mailbox = process.env.CONTACT_EMAIL ?? "";
    expect(mailbox).toContain("@");

    const bodies: Promise<string>[] = [];
    page.on("response", (response) => {
      if (["document", "script"].includes(response.request().resourceType()))
        bodies.push(response.text());
    });
    await page.goto(route, { waitUntil: "networkidle" });

    const sources = await Promise.all(bodies);
    // The page and its scripts, the form's own among them.
    expect(sources.length).toBeGreaterThan(1);
    expect(sources.filter((text) => text.includes(mailbox))).toEqual([]);
  });
}

for (const [locale, copy] of Object.entries(COPY)) {
  for (const [name, form] of Object.entries(FORMS)) {
    test.describe(`${name} form (${locale})`, () => {
      test("sends one email and says so", async ({ page }) => {
        const marker = randomUUID();
        const { submit } = await open(page, copy, form.route);
        await form.fill(page, `Hello there ${marker}`);
        await submit.click();
        await form.expectSent(page, copy);
        expect(await countEmails(marker)).toBe(1);
      });

      test("says what to do when it can't send", async ({ page }) => {
        const marker = randomUUID();
        const message = `Hello there ${marker}`;
        const { submit, failure } = await open(page, copy, form.route);
        await form.fill(page, message);

        await page.route(`**${form.route}`, (route) =>
          route.request().method() === "POST"
            ? route.fulfill({ status: 500, body: "Internal Server Error" })
            : route.fallback(),
        );
        await submit.click();
        await expect(failure).toContainText(copy.failed);
        await expect(failure).toHaveRole("alert");
        await expectAddress(page);
        await expect(submit).toBeFocused();
        await expect(page.locator(form.message)).toHaveValue(message);
        await expectAccessible(page);

        // Trying again is enough.
        await page.unroute(`**${form.route}`);
        await submit.click();
        await form.expectSent(page, copy);
        await expect(failure).toHaveCount(0);
        expect(await countEmails(marker)).toBe(1);
      });
    });
  }

  test(`a sixth message has to wait (${locale})`, async ({ page }) => {
    const marker = randomUUID();
    const { route, fill, message } = FORMS.contact;
    const { submit, failure } = await open(page, copy, route);
    for (let sent = 1; sent <= 5; sent++) {
      await fill(page, `Hello there ${marker}`);
      await submit.click();
      await expect(page.locator(message)).toHaveValue("");
    }
    await fill(page, `Hello there ${marker}`);
    await submit.click();
    await expect(failure).toContainText(copy.tooMany);
    await expectAddress(page);
    await expect(page.locator(message)).toHaveValue(`Hello there ${marker}`);
    expect(await countEmails(marker)).toBe(5);
  });

  test(`offline, it waits for the connection (${locale})`, async ({
    page,
    context,
  }) => {
    const marker = randomUUID();
    const { route, fill, message, expectSent } = FORMS.contact;
    const { submit, failure } = await open(page, copy, route);
    await fill(page, `Hello there ${marker}`);

    await context.setOffline(true);
    await submit.click();
    await expect(failure).toContainText(copy.offline);
    await expectAddress(page);
    await expect(page.locator(message)).toHaveValue(`Hello there ${marker}`);

    await context.setOffline(false);
    await expectSent(page, copy);
    await expect(failure).toHaveCount(0);
    expect(await countEmails(marker)).toBe(1);
  });

  test(`missing answers are explained (${locale})`, async ({ page }) => {
    const { submit } = await open(page, copy, FORMS.contact.route);
    await submit.click();
    const errors = page.locator("main form [data-slot=field-error]");
    await expect(errors.nth(0)).toHaveText(copy.topic);
    await expect(errors.nth(1)).toHaveText(copy.name);
    await expect(page.locator("#contact-form-topic")).toBeFocused();
  });
}
