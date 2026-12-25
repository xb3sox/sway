import {
  expect,
  test,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import { createHmac, randomUUID } from "node:crypto";

import { pathsConfig } from "~/config/paths";

import { seedAdmin } from "../constants";
import { installConsentBannerHandler } from "../helpers/consent";
import { extractAuthLink, waitForEmailHtml } from "../helpers/mailbox";
import { visitor } from "../helpers/visitor";

const PASSWORD = "N3w-Pa$$w0rd!";

const COPY = {
  en: {
    expired: "This link has expired",
    spent: "This link no longer works",
    done: "Your email is already confirmed",
    blocked: "Your account can't be deleted yet",
    wrongAccount: "This link is for another account",
    send: "Send a new link",
    sent: "Check your inbox.",
    limit: "Too many tries. Wait a minute, then send it again.",
    updatePassword: "Update password",
    signIn: "Sign in",
    signInToDelete: "Sign in to delete your account",
    confirmDelete: "Delete this account?",
    deleteCta: "Delete Account",
    sendDelete: "Send confirmation link",
    switchAccount: "Use another account",
    deleted: "Your account is deleted",
    otherEmail: "You're signed in with another email.",
  },
  ar: {
    expired: "انتهت صلاحية هذا الرابط",
    spent: "لم يعد هذا الرابط يعمل",
    done: "بريدك الإلكتروني مؤكَّد بالفعل",
    blocked: "لا يمكن حذف حسابك الآن",
    wrongAccount: "هذا الرابط لحساب آخر",
    send: "إرسال رابط جديد",
    sent: "تحقق من بريدك الوارد.",
    limit: "محاولات كثيرة. انتظر دقيقة، ثم أرسله مرة أخرى.",
    updatePassword: "تحديث كلمة المرور",
    signIn: "تسجيل الدخول",
    signInToDelete: "سجّل الدخول لحذف حسابك",
    confirmDelete: "هل تريد حذف هذا الحساب؟",
    deleteCta: "حذف الحساب",
    sendDelete: "إرسال رابط التأكيد",
    switchAccount: "استخدام حساب آخر",
    deleted: "حُذف حسابك",
    otherEmail: "أنت مسجّل الدخول ببريد آخر.",
  },
} as const;

const newAddress = () => `link-${randomUUID()}@example.com`;

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/** A confirm link of ours whose hour is over. */
const expiredConfirmLink = (email: string) => {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is needed to sign the link");
  const past = Math.floor(Date.now() / 1000) - 60;
  const body = `${encode({ alg: "HS256" })}.${encode({ email, iat: past - 3600, exp: past })}`;
  const signature = createHmac("sha256", secret)
    .update(body)
    .digest("base64url");
  return `/api/auth/verify-email?token=${body}.${signature}&callbackURL=%2Fdashboard`;
};

/** The newest link of this kind in the inbox, other than one seen before. */
const linkFrom = async (email: string, route: string, seen?: string) => {
  let link: string | null = null;
  await expect(async () => {
    link = extractAuthLink((await waitForEmailHtml(email)) ?? "", route);
    expect(link).toBeTruthy();
    expect(link).not.toBe(seen);
  }).toPass({ timeout: 15_000 });
  return link!;
};

const fill = async (page: Page, field: string, value: string) => {
  await page.waitForLoadState("networkidle");
  await page.locator(field).fill(value);
};

for (const locale of ["en", "ar"] as const) {
  const copy = COPY[locale];

  test.describe(`links from an email (${locale})`, () => {
    test.use({ locale });
    test.beforeEach(async ({ page }) => {
      await page.context().setExtraHTTPHeaders(visitor());
      await installConsentBannerHandler(page);
    });

    // Playwright closes only its own page: left open, these pile up until the
    // worker can't start another browser.
    const opened: BrowserContext[] = [];
    test.afterEach(async () => {
      await Promise.all(opened.splice(0).map((context) => context.close()));
    });

    const post = async (page: Page, route: string, data: object) => {
      const { origin } = new URL(test.info().project.use.baseURL ?? "");
      const response = await page.request.post(`/api/auth/${route}`, {
        headers: { ...visitor(), origin, "accept-language": locale },
        data,
      });
      expect(response.status()).toBe(200);
      const body: { id?: string } = await response.json();
      return body;
    };

    const signUp = async (page: Page, email: string) => {
      await post(page, "sign-up/email", {
        email,
        password: PASSWORD,
        name: "Link test",
        callbackURL: "/dashboard",
      });
      return linkFrom(email, "verify-email");
    };

    /** A new account, signed in on this page. */
    const signUpAndConfirm = async (page: Page) => {
      const email = newAddress();
      await page.goto(await signUp(page, email));
      await expect(page).toHaveURL(/\/dashboard/);
      return email;
    };

    const signIn = async (page: Page, email: string) => {
      await fill(page, "#password-login-email", email);
      await fill(page, "#password-login-password", PASSWORD);
      await page.locator("#password-login-form button[type=submit]").click();
    };

    const expectScreen = async (page: Page, title: string) => {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      expect(page.url()).not.toMatch(/token|@|%40/);
    };

    const sendNewLink = async (page: Page, email?: string) => {
      if (email) await fill(page, "#link-email", email);
      await page.getByRole("button", { name: copy.send }).click();
      await expect(page.getByRole("status")).toContainText(copy.sent);
      expect(page.url()).not.toMatch(/token|@|%40/);
    };

    const otherBrowser = async (
      page: Page,
      options?: BrowserContextOptions,
    ) => {
      const context = await page
        .context()
        .browser()!
        .newContext({
          locale,
          baseURL: test.info().project.use.baseURL,
          extraHTTPHeaders: visitor(),
          ...options,
        });
      opened.push(context);
      const other = await context.newPage();
      await installConsentBannerHandler(other);
      return other;
    };

    /** Signs in from a browser that has never been here. */
    const passwordSignIn = async (page: Page, email: string) => {
      const visit = await otherBrowser(page);
      const response = await visit.request.post("/api/auth/sign-in/email", {
        headers: { origin: new URL(page.url()).origin },
        data: { email, password: PASSWORD },
      });
      return response.status();
    };

    /** Only admins can create an organization. */
    const makeAdmin = async (page: Page) => {
      const session = await page.request.get("/api/auth/get-session");
      const { user }: { user: { id: string } } = await session.json();
      const admin = await otherBrowser(page);
      await post(admin, "sign-in/email", seedAdmin);
      await post(admin, "admin/set-role", { userId: user.id, role: "admin" });
      // The session in the cookie still has the old role.
      await page.request.get("/api/auth/get-session?disableCookieCache=true");
    };

    const requestDeletion = async (page: Page, email: string) => {
      await page.goto(pathsConfig.dashboard.user.settings.index);
      await page.getByRole("button", { name: copy.deleteCta }).click();
      await page.getByRole("button", { name: copy.sendDelete }).click();
      return linkFrom(email, "delete-user/callback");
    };

    test("confirm: an expired link gets a new one, a used one says so", async ({
      page,
    }) => {
      const email = newAddress();
      const first = await signUp(page, email);

      await page.goto(expiredConfirmLink(email));
      await expectScreen(page, copy.expired);
      await sendNewLink(page, email);

      const link = await linkFrom(email, "verify-email", first);
      await page.goto(link);
      await expect(page).toHaveURL(/\/dashboard/);

      const other = await otherBrowser(page);
      await other.goto(link);
      await expectScreen(other, copy.done);
    });

    test("sign-in: a used link gets a new one", async ({ page }) => {
      const email = newAddress();
      await post(page, "sign-in/magic-link", {
        email,
        callbackURL: "/dashboard",
        errorCallbackURL: "/auth/error",
      });
      const link = await linkFrom(email, "magic-link/verify");
      await page.goto(link);
      await expect(page).toHaveURL(/\/dashboard/);

      const other = await otherBrowser(page);
      await other.goto(link);
      await expectScreen(other, copy.spent);
      await sendNewLink(other, email);

      await other.goto(await linkFrom(email, "magic-link/verify", link));
      await expect(other).toHaveURL(/\/dashboard/);
    });

    test("reset: a used link gets a new one", async ({ page }) => {
      const email = newAddress();
      await signUp(page, email);
      await post(page, "request-password-reset", {
        email,
        redirectTo: pathsConfig.auth.updatePassword,
      });
      const link = await linkFrom(email, "reset-password/");

      // The same link, open twice: the second form is too late.
      const other = await otherBrowser(page);
      await other.goto(link);
      await page.goto(link);
      for (const tab of [page, other]) {
        await fill(tab, "#update-password-password", PASSWORD);
        await tab.getByRole("button", { name: copy.updatePassword }).click();
        if (tab === page) await expect(tab).toHaveURL(/\/auth\/login/);
      }
      await expect(other.getByRole("heading", { level: 1 })).toHaveText(
        copy.spent,
      );

      await other.goto(link);
      await expectScreen(other, copy.spent);
      await sendNewLink(other, email);

      await other.goto(await linkFrom(email, "reset-password/", link));
      await expect(other.locator("#update-password-password")).toBeVisible();
    });

    test("delete: works in another browser, only for its own account", async ({
      page,
    }) => {
      test.slow(); // two accounts and ten pages: up to 25 s in WebKit
      const email = await signUpAndConfirm(page);
      const link = await requestDeletion(page, email);

      const other = await otherBrowser(page);
      const stranger = newAddress();
      await signUp(other, stranger).then((url) => other.goto(url));
      await expect(other).toHaveURL(/\/dashboard/);

      // Signed in as someone else: nothing is deleted, the link still works.
      await other.goto(link);
      await expectScreen(other, copy.wrongAccount);
      await other.getByRole("button", { name: copy.switchAccount }).click();
      await expect(other).toHaveURL(/\/auth\/login/);
      expect(other.url()).not.toMatch(/token|@|%40/);

      // Signed out: asked to sign in, then to confirm.
      await other.goto(link);
      await expectScreen(other, copy.signInToDelete);
      await other.getByRole("link", { name: copy.signIn, exact: true }).click();
      await signIn(other, email);
      await expectScreen(other, copy.confirmDelete);
      await expect(other.getByText(email)).toBeVisible();
      await other.getByRole("button", { name: copy.deleteCta }).click();
      await expect(other).toHaveURL(/\/auth\/deleted/);
      await expectScreen(other, copy.deleted);

      // Gone, and the stranger is not.
      expect(await passwordSignIn(page, email)).toBe(401);
      expect(await passwordSignIn(page, stranger)).toBe(200);

      // A new link goes to whoever signs in, so that comes first.
      await other.goto(link);
      await expectScreen(other, copy.spent);
      await other.getByRole("link", { name: copy.send }).click();
      await expect(other).toHaveURL(/\/auth\/login\?redirectTo=/);
      expect(other.url()).not.toMatch(/token|@|%40/);
    });

    test("delete: an account that must stay for now is kept", async ({
      page,
    }) => {
      const email = await signUpAndConfirm(page);
      const link = await requestDeletion(page, email);
      await makeAdmin(page);
      const { id } = await post(page, "organization/create", {
        name: "Link test",
        slug: `link-${randomUUID()}`,
      });

      await page.goto(link);
      await expectScreen(page, copy.blocked);
      await page.goto(pathsConfig.dashboard.user.index);
      await expect(page).toHaveURL(/\/dashboard/);
      expect(await passwordSignIn(page, email)).toBe(200);

      // The same link works once nothing keeps the account.
      await post(page, "organization/delete", { organizationId: id });
      await page.goto(link);
      await expectScreen(page, copy.deleted);
      expect(await passwordSignIn(page, email)).toBe(401);
    });

    test("confirm: while signed in, a new link says what is wrong", async ({
      page,
    }) => {
      const email = await signUpAndConfirm(page);
      const known = newAddress();
      await signUp(await otherBrowser(page), known);

      for (const [address, answer] of [
        [email, copy.done],
        [known, copy.otherEmail],
        [newAddress(), copy.otherEmail],
      ] as const) {
        await page.goto("/auth/error?link=confirm-email&reason=expired");
        await fill(page, "#link-email", address);
        await page.getByRole("button", { name: copy.send }).click();
        await expect(page.getByRole("main").getByRole("alert")).toContainText(
          answer,
        );
        await expect(page.locator("#link-email")).toHaveValue(address);
      }
    });

    test("delete: one click in the same browser, and a new link when signed in", async ({
      page,
    }) => {
      const email = await signUpAndConfirm(page);
      await page.goto("/api/auth/delete-user/callback?token=old&callbackURL=/");
      await expectScreen(page, copy.spent);
      await sendNewLink(page);

      await page.goto(await linkFrom(email, "delete-user/callback"));
      await expect(page).toHaveURL(/\/auth\/deleted/);
      await expectScreen(page, copy.deleted);
    });

    for (const kind of ["confirm-email", "magic-link", "reset-password"]) {
      test(`${kind}: a new link doesn't say who has an account`, async ({
        page,
      }) => {
        const known = newAddress();
        await signUp(page, known);
        const answers: string[] = [];
        for (const email of [known, newAddress()]) {
          const visit = await otherBrowser(page);
          await visit.goto(`/auth/error?link=${kind}&reason=spent`);
          await expectScreen(visit, copy.spent);
          await sendNewLink(visit, email);
          answers.push(await visit.getByRole("main").innerText());
        }
        expect(answers[0]).toBe(answers[1]);
      });
    }

    test("delete: asking too often is refused, and says so", async ({
      page,
    }) => {
      await signUpAndConfirm(page);
      for (let i = 0; i < 3; i++) {
        await page.goto("/auth/error?link=delete-account&reason=spent");
        await sendNewLink(page);
      }
      await page.goto("/auth/error?link=delete-account&reason=spent");
      await page.getByRole("button", { name: copy.send }).click();
      await expect(page.getByText(copy.limit)).toBeVisible();
    });
  });
}
