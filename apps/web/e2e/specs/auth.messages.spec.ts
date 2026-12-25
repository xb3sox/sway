import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { pathsConfig } from "~/config/paths";

import { e2eUser } from "../constants";
import { expectAccessible } from "../helpers/axe";
import { installConsentBannerHandler } from "../helpers/consent";
import { extractAuthLink, waitForEmailHtml } from "../helpers/mailbox";
import { visitor } from "../helpers/visitor";

const COPY = {
  en: {
    path: "",
    wrong:
      "Wrong email or password. Check both and try again. If you just signed up, confirm your address first with the link we emailed you.",
    tooMany: "Too many tries. Wait a minute, then try again.",
    offline:
      "We can't reach YOVLO. Check your internet connection and try again.",
    server: "Something went wrong on our side. Try again in a minute.",
    adultsOnly:
      "You must be 18 or older to use YOVLO. Read our terms and privacy policy.",
    inbox: "Check your inbox",
    confirm: "Confirm your email address",
    locked:
      "Your account is temporarily locked due to too many failed verification attempts. Please try again later.",
    signInAgain: "Sign in again to continue.",
    addPasskey: "Add passkey",
    alreadyAdded: "This passkey is already in your account.",
    passkeyLogin: "Login with passkey",
  },
  es: {
    path: "/es",
    wrong:
      "Correo o contraseña incorrectos. Revísalos e inténtalo otra vez. Si acabas de registrarte, confirma primero tu dirección con el enlace que te enviamos por correo.",
    tooMany: "Demasiados intentos. Espera un minuto e inténtalo otra vez.",
    offline:
      "No podemos conectar con YOVLO. Revisa tu conexión a internet e inténtalo otra vez.",
    server:
      "Algo ha fallado por nuestra parte. Inténtalo otra vez en un minuto.",
    adultsOnly:
      "Debes tener 18 años o más para usar YOVLO. Lee nuestros términos y la política de privacidad.",
    inbox: "Revisa tu correo",
    confirm: "Confirma tu dirección de correo electrónico",
    locked:
      "Tu cuenta está bloqueada temporalmente por demasiados intentos fallidos de verificación. Inténtalo más tarde.",
    signInAgain: "Inicia sesión otra vez para continuar.",
    addPasskey: "Añadir llave de acceso",
    alreadyAdded: "Esta llave de acceso ya está en tu cuenta.",
    passkeyLogin: "Iniciar sesión con llave de acceso",
  },
  ar: {
    path: "/ar",
    wrong:
      "البريد الإلكتروني أو كلمة المرور غير صحيحة. تحقق منهما وحاول مرة أخرى. إذا كنت قد سجّلت للتو، فأكّد عنوانك أولًا عبر الرابط الذي أرسلناه إلى بريدك.",
    tooMany: "محاولات كثيرة. انتظر دقيقة، ثم حاول مرة أخرى.",
    offline: "تعذّر الاتصال بـ YOVLO. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.",
    server: "حدث خطأ من جهتنا. حاول مرة أخرى بعد دقيقة.",
    adultsOnly:
      "يجب أن يكون عمرك 18 عامًا أو أكثر لاستخدام YOVLO. اقرأ الشروط وسياسة الخصوصية.",
    inbox: "تحقق من بريدك الوارد",
    confirm: "أكّد عنوان بريدك الإلكتروني",
    locked:
      "حسابك مقفل مؤقتًا بسبب كثرة محاولات التحقق الفاشلة. يرجى المحاولة لاحقًا.",
    signInAgain: "سجّل الدخول مرة أخرى للمتابعة.",
    addPasskey: "إضافة مفتاح مرور",
    alreadyAdded: "مفتاح المرور هذا مضاف إلى حسابك من قبل.",
    passkeyLogin: "تسجيل الدخول بمفتاح المرور",
  },
} as const;

const PASSWORD = "N3w-Pa$$w0rd!";
const newAddress = () => `words-${randomUUID()}@example.com`;

const FORMS = {
  login: "password-login",
  register: "register",
} as const;

const open = async (page: Page, path: string, form: keyof typeof FORMS) => {
  await installConsentBannerHandler(page);
  await page.context().setExtraHTTPHeaders(visitor());
  await page.goto(`${path}${pathsConfig.auth[form]}`);
  await page.waitForLoadState("networkidle");

  const id = FORMS[form];
  return {
    fill: async (email: string, password: string) => {
      await page.locator(`#${id}-email`).fill(email);
      await page.locator(`#${id}-password`).fill(password);
    },
    submit: () => page.locator(`#${id}-form button[type=submit]`).click(),
    /** Beside the form, and announced. */
    message: page.locator(`#${id}-form [role=alert]`),
  };
};

for (const [locale, copy] of Object.entries(COPY)) {
  test.describe(`messages (${locale})`, () => {
    test("a wrong password and an unknown email get one answer, then a limit", async ({
      page,
    }) => {
      const { fill, submit, message } = await open(page, copy.path, "login");

      // Shorter than a new password may be: it can be somebody's old one.
      await fill(e2eUser.email, "short");
      await submit();
      await expect(message).toHaveText(copy.wrong);
      await expect(page.locator("[data-slot=toast]")).toHaveCount(0);
      await expectAccessible(page);

      // It stays while they type.
      await fill(newAddress(), "not-the-password");
      await expect(message).toHaveText(copy.wrong);
      const answer = page.waitForResponse("**/api/auth/sign-in/email");
      await submit();
      expect((await answer).status()).toBe(401);
      await expect(message).toHaveText(copy.wrong);

      await expect(async () => {
        await submit();
        await expect(message).toHaveText(copy.tooMany, { timeout: 2_000 });
      }).toPass();
    });

    for (const form of ["login", "register"] as const) {
      test(`offline and a server error are explained on ${form}`, async ({
        page,
        context,
      }) => {
        const { fill, submit, message } = await open(page, copy.path, form);
        await fill(newAddress(), PASSWORD);

        await context.setOffline(true);
        await submit();
        await expect(message).toHaveText(copy.offline);
        await expect(page.locator("[data-slot=toast]")).toHaveCount(0);
        await context.setOffline(false);

        await page.route("**/api/auth/sign-*/email", (route) =>
          route.fulfill({ status: 502, body: "<h1>Bad gateway</h1>" }),
        );
        await submit();
        await expect(message).toHaveText(copy.server);
        await expectAccessible(page);
      });
    }

    test("sign-up says 18 or older and links the terms", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, copy.path, "register");

      const line = page.locator("#register-form p");
      await expect(line).toHaveText(copy.adultsOnly);
      await expectAccessible(page);
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      ).toBe(true);

      const links = line.getByRole("link");
      await expect(links).toHaveCount(2);
      await expect(links.last()).toHaveAttribute(
        "href",
        pathsConfig.marketing.legal("privacy-policy"),
      );
      await links.first().click();
      await expect(page).toHaveURL(
        new RegExp(
          `${copy.path}${pathsConfig.marketing.legal("terms-and-conditions")}$`,
        ),
      );
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
    });

    test("signing up works from the form to the dashboard", async ({
      page,
    }) => {
      await signUp(page, copy);
    });

    test("a lock says so, not to wait a minute", async ({ page }) => {
      const { fill, submit, message } = await open(page, copy.path, "login");
      // The server's own answer to a locked account.
      await page.route("**/api/auth/sign-in/email", (route) =>
        route.fulfill({
          status: 429,
          json: {
            code: "auth:error.twoFactor.accountTemporarilyLocked",
            message: "x",
          },
        }),
      );
      await fill(newAddress(), PASSWORD);
      await submit();
      await expect(message).toHaveText(copy.locked);
    });

    test("an ended session is explained", async ({ page, context }) => {
      await signUp(page, copy);
      await page.goto(
        `${copy.path}${pathsConfig.dashboard.user.settings.security}`,
      );
      await page.waitForLoadState("networkidle");
      // The session ends in another tab.
      await page.locator("#user-current-password").fill(PASSWORD);
      await page.locator("#user-new-password").fill(`${PASSWORD}2`);
      await context.clearCookies({ name: /session/ });
      await page.locator("#user-new-password").press("Enter");
      await expect(
        page.locator("#user-edit-password-form [role=alert]"),
      ).toHaveText(copy.signInAgain);
    });

    test("passkey problems are explained", async ({
      page,
      context,
      browserName,
    }) => {
      test.skip(
        browserName !== "chromium",
        "The virtual passkey comes from the DevTools protocol",
      );
      const toast = page.locator("[data-slot=toast]");
      const add = page.getByRole("button", { name: copy.addPasskey });
      await signUp(page, copy);
      const cdp = await context.newCDPSession(page);
      await cdp.send("WebAuthn.enable");
      await cdp.send("WebAuthn.addVirtualAuthenticator", {
        options: {
          protocol: "ctap2",
          transport: "internal",
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          automaticPresenceSimulation: true,
        },
      });
      await page.goto(
        `${copy.path}${pathsConfig.dashboard.user.settings.security}`,
      );

      // Closing the prompt is their choice, not a problem.
      await page.evaluate(() => {
        Object.defineProperty(navigator.credentials, "create", {
          configurable: true,
          value: () => {
            Reflect.deleteProperty(navigator.credentials, "create");
            document.body.dataset.closed = "true";
            return Promise.reject(
              new DOMException("See: https://www.w3.org/", "NotAllowedError"),
            );
          },
        });
      });
      await add.click();
      await expect(page.locator("body[data-closed]")).toBeAttached();
      await expect(add).toBeEnabled();
      await expect(toast).toHaveCount(0);

      await add.click();
      await expect(toast).toHaveCount(1);
      await page.reload();
      await add.click();
      await expect(toast).toContainText(copy.alreadyAdded);

      await context.clearCookies({ name: /session/ });
      // The connection is lost after the browser did its part.
      await page.route("**/passkey/verify-authentication", (route) =>
        route.abort("internetdisconnected"),
      );
      await open(page, copy.path, "login");
      await page.getByRole("button", { name: copy.passkeyLogin }).click();
      await expect(page.locator("[data-slot=form-error]")).toHaveText(
        copy.offline,
      );
      await expectAccessible(page);
    });
  });
}

/** From the form, through the email, to the dashboard. */
const signUp = async (
  page: Page,
  copy: (typeof COPY)[keyof typeof COPY],
): Promise<void> => {
  const email = newAddress();
  const { fill, submit } = await open(page, copy.path, "register");
  await fill(email, PASSWORD);
  await submit();
  await expect(page.getByRole("heading", { name: copy.inbox })).toBeVisible();
  await expectAccessible(page);

  let link: string | null = null;
  await expect(async () => {
    const html = await waitForEmailHtml(email, { subject: copy.confirm });
    link = extractAuthLink(html ?? "", "verify-email");
    expect(link).toBeTruthy();
  }).toPass({ timeout: 15_000 });
  await page.goto(link!);
  await expect(page).toHaveURL(
    new RegExp(`${copy.path}${pathsConfig.dashboard.user.index}`),
  );
};
