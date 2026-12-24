import { expect, test } from "@playwright/test";
import { createRequire } from "node:module";

import { dismissPreviewConsent } from "../helpers/preview-consent";

import type { Page, Request } from "@playwright/test";

/** The home page opens with the panel: a sample reply the visitor can send. */
const HOME = {
  en: {
    path: "/",
    sample: "Sample chat",
    draft: "Draft, not sent",
    send: "Send",
    sent: "Sent by you",
    again: "Try again",
    nothingLeaves: "Nothing leaves this page",
    madeUp: "names and chats on this page are made up",
    region: "not available in the EU, EEA and UK",
  },
  es: {
    path: "/es",
    sample: "Chat de ejemplo",
    draft: "Borrador, sin enviar",
    send: "Enviar",
    sent: "Enviado por ti",
    again: "Probar otra vez",
    nothingLeaves: "No sale nada de esta página",
    madeUp: "nombres y los chats de esta página son inventados",
    region: "no están disponibles en la UE, el EEE ni el Reino Unido",
  },
  ar: {
    path: "/ar",
    sample: "محادثة للمثال",
    draft: "مسودة، لم تُرسل",
    send: "أرسل",
    sent: "أرسلتها أنت",
    again: "جرّب مرة أخرى",
    nothingLeaves: "لا يخرج شيء من هذه الصفحة",
    madeUp: "الأسماء والمحادثات في هذه الصفحة خيالية",
    region: "غير متاحين في الاتحاد الأوروبي",
  },
} as const;

const WIDTHS = [390, 768, 1440] as const;
const SCHEMES = ["light", "dark"] as const;
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

const demo = (page: Page) => page.locator("#sample");
const bubble = (page: Page) => demo(page).locator("[data-sample]");

const colorOf = (page: Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = `var(--${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, token);

/** One press is enough: the button waits until it can answer. */
const send = async (page: Page, press: () => Promise<void>) => {
  await expect(demo(page).getByRole("button")).toBeEnabled();
  await press();
  await expect(bubble(page)).toHaveAttribute("data-sample", "sent");
};

for (const [locale, words] of Object.entries(HOME))
  for (const width of WIDTHS)
    for (const colorScheme of SCHEMES)
      test(`home shows the panel, no photo, no axe finding (${locale}, ${width}, ${colorScheme})`, async ({
        page,
      }) => {
        const problems: string[] = [];
        const pictures: string[] = [];
        page.on("console", (message) => {
          if (
            ["error", "warning"].includes(message.type()) &&
            // Firefox notes the body direction the consent banner needs in
            // Arabic (globals.css); it is on every page and harmless.
            !message.text().includes("css-writing-modes-3/#principal-flow")
          )
            problems.push(message.text());
        });
        page.on("pageerror", (error) => problems.push(error.message));
        page.on("request", (request) => {
          if (
            request.resourceType() === "image" &&
            // The browser's own tab icon: Firefox asks for the Apple one too.
            !/\/(icon\.svg|apple-icon\.png)/.test(request.url())
          )
            pictures.push(request.url());
        });

        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(words.path);
        await dismissPreviewConsent(page);

        await expect(
          demo(page).getByText(words.sample).filter({ visible: true }),
        ).toHaveCount(1);
        await expect(
          demo(page).getByText(words.draft, { exact: true }),
        ).toBeVisible();
        await expect(
          page.locator("main").getByText(words.madeUp),
        ).toBeVisible();
        await expect(
          page.locator("#safety").getByText(words.region),
        ).toBeVisible();

        // Lazy pictures load on the way down.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 600) {
            window.scrollTo(0, y);
            await new Promise((done) => setTimeout(done, 30));
          }
        });
        await page.waitForLoadState("networkidle");
        expect(pictures).toEqual([]);
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(0);

        await page.addScriptTag({ path: axePath });
        const findings = await page.evaluate(async () => {
          const { axe } = window as unknown as {
            axe: typeof import("axe-core");
          };
          const { violations } = await axe.run(document);
          return violations.map(
            ({ id, nodes }) => `${id}: ${nodes[0]?.target.join(" ")}`,
          );
        });
        expect(findings).toEqual([]);
        expect(problems).toEqual([]);
      });

for (const [locale, words] of Object.entries(HOME))
  test(`the keyboard sends the sample, and starts it again (${locale})`, async ({
    page,
  }) => {
    await page.goto(words.path);
    await dismissPreviewConsent(page);
    const button = demo(page).getByRole("button");
    await expect(button).toHaveAccessibleName(words.send);
    await expect(bubble(page)).toHaveCSS(
      "background-color",
      await colorOf(page, "draft"),
    );
    // Nothing is read out before the visitor acts.
    const spoken = demo(page).getByRole("status");
    await expect(spoken).toHaveText("");

    await expect(demo(page).getByText(words.nothingLeaves)).toBeVisible();

    await expect(button).toBeEnabled();
    await button.focus();
    await send(page, () => page.keyboard.press("Enter"));
    await expect(button).toBeFocused();
    await expect(button).toHaveAccessibleName(words.again);
    await expect(spoken).toContainText(words.sent);
    await expect(spoken).toContainText(words.nothingLeaves);
    await expect(demo(page).getByText(words.draft)).toHaveCount(0);
    await expect(bubble(page)).toHaveCSS(
      "background-color",
      await colorOf(page, "sent"),
    );

    await page.keyboard.press("Space");
    await expect(bubble(page)).toHaveAttribute("data-sample", "draft");
    await expect(button).toBeFocused();
    await expect(spoken).toHaveText(words.draft);
  });

test("the sample asks for nothing, keeps nothing and works offline", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await dismissPreviewConsent(page);
  await page.waitForLoadState("networkidle");
  const kept = () =>
    page.evaluate(() =>
      JSON.stringify([
        Object.entries(localStorage),
        Object.entries(sessionStorage),
        document.cookie,
      ]),
    );
  const before = await kept();
  const requests: string[] = [];
  const listen = (request: Request) => requests.push(request.url());
  page.on("request", listen);

  const button = demo(page).getByRole("button");
  await send(page, () => button.click());
  await button.click();
  await expect(bubble(page)).toHaveAttribute("data-sample", "draft");
  await page.waitForTimeout(1_000); // a late request would show by now
  expect(requests).toEqual([]);
  expect(await kept()).toBe(before);

  // Next.js itself checks for the connection once it is gone.
  page.off("request", listen);
  await context.setOffline(true);
  await send(page, () => button.click());
});

test("Send waits until it can answer", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(demo(page).getByRole("button")).toBeDisabled();
  await context.close();
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("a tap sends the sample", async ({ page }) => {
    await page.goto("/");
    await dismissPreviewConsent(page);
    const button = demo(page).getByRole("button");
    await send(page, () => button.tap());
    const box = await button.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  });
});

test("reduced motion changes the sample at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(bubble(page)).toHaveCSS("transition-duration", "0s");
});
