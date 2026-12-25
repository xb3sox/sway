// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axe from "axe-core";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { config, SubscriptionStatus } from "@workspace/billing";
import { I18nProvider, loadLocaleResources } from "@workspace/i18n";

import { SubscriptionsList } from "./subscriptions-list";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn<() => void>() }),
  usePathname: () => "/",
  useParams: () => ({}),
}));

vi.mock("~/config/app", () => ({
  appConfig: { url: "http://localhost:3000" },
}));

vi.mock("~/modules/billing/lib/api", () => ({
  billing: {
    queries: {
      summary: {
        get: () => ({ queryKey: ["summary"], queryFn: () => [] }),
      },
    },
    mutations: { portal: { get: {} } },
  },
}));

// The real client clears its session a second later, when jsdom may be gone.
vi.mock("~/lib/auth/client", () => ({
  authClient: {
    useSession: () => ({ data: null }),
    organization: { checkRolePermission: () => false },
  },
}));

const NOW = new Date(2026, 11, 5, 12);
const START = new Date(2026, 10, 24, 12);
const END = new Date(2026, 11, 24, 13);

const render = async (
  locale: string,
  subscription: Record<string, unknown> = {},
) => {
  const client = new QueryClient();
  client.setQueryData(
    ["summary"],
    [
      {
        subscriptions: [
          {
            id: "subscription-1",
            variantId: config.plans[1]?.variants[0]?.id,
            status: SubscriptionStatus.ACTIVE,
            store: "stripe",
            periodStartsAt: START,
            periodEndsAt: END,
            trialStartsAt: null,
            trialEndsAt: null,
            ...subscription,
          },
        ],
      },
    ],
  );
  const resources = await loadLocaleResources(locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  document.title = "YOVLO";
  document.body.innerHTML = renderToStaticMarkup(
    <I18nProvider locale={locale} resources={resources}>
      <QueryClientProvider client={client}>
        <main>
          <h1>YOVLO</h1>
          <SubscriptionsList referenceId="user-1" referenceType="user" />
        </main>
      </QueryClientProvider>
    </I18nProvider>,
  );
  return document.body.textContent ?? "";
};

const progressName = () => {
  const bar = document.querySelector('[role="progressbar"]');
  const id = bar?.getAttribute("aria-labelledby") ?? "";
  return document.getElementById(id)?.textContent;
};

const progressText = () =>
  document
    .querySelector('[role="progressbar"]')
    ?.getAttribute("aria-valuetext");

/** Contrast needs a real layout; the browser check covers it. */
const violations = async () => {
  const result = await axe.run(document, {
    rules: { "color-contrast": { enabled: false } },
  });
  return result.violations.map(({ id }) => id);
};

describe("the billing page with a plan", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["en", "19 days remaining", "Current billing cycle", "Nov 24", "Dec 24"],
    [
      "es",
      "19 días restantes",
      "Ciclo de facturación actual",
      "24 nov",
      "24 dic",
    ],
    ["ar", "بقي 19 يومًا", "دورة الفوترة الحالية", "24 نوفمبر", "24 ديسمبر"],
  ])("reads fully in %s", async (locale, days, name, start, end) => {
    const text = await render(locale);
    expect(text).toContain(days);
    expect(text).toContain(start);
    expect(text).toContain(end);
    expect(text).not.toMatch(/\d(st|nd|rd|th)/);
    expect(progressName()).toBe(name);
    // 11 of the 30 days are gone; said the way the page writes numbers.
    expect(progressText()).toBe(
      new Intl.NumberFormat(locale, { style: "percent" }).format(0.37),
    );
    expect(await violations()).toEqual([]);
  });

  it.each([
    ["en", "Free trial", "Less than a day remaining"],
    ["es", "Prueba gratis", "Queda menos de un día"],
    ["ar", "تجربة مجانية", "بقي أقل من يوم"],
  ])("reads a trial ending today in %s", async (locale, name, days) => {
    const text = await render(locale, {
      status: SubscriptionStatus.TRIALING,
      trialStartsAt: START,
      trialEndsAt: new Date(2026, 11, 5, 20),
    });
    expect(text).toContain(days);
    expect(progressName()).toBe(name);
    expect(await violations()).toEqual([]);
  });

  it.each([
    [SubscriptionStatus.CANCELED, "ملغى"],
    [SubscriptionStatus.PAST_DUE, "متأخر السداد"],
  ])("shows a %s plan with no period", async (status, label) => {
    expect(await render("ar", { status })).toContain(label);
    expect(document.querySelector('[role="progressbar"]')).toBeNull();
    expect(await violations()).toEqual([]);
  });

  it.each([
    [SubscriptionStatus.PAST_DUE, true],
    [SubscriptionStatus.UNPAID, true],
    [SubscriptionStatus.PAUSED, true],
    // The portal's first page can already cancel these.
    [SubscriptionStatus.ACTIVE, false],
    [SubscriptionStatus.TRIALING, false],
    [SubscriptionStatus.CANCELED, false],
  ])("a %s plan has its own cancel button: %s", async (status, isShown) => {
    const text = await render("en", { status });
    expect(text.includes("Cancel subscription")).toBe(isShown);
  });

  it("says that an unfinished payment ends by itself", async () => {
    const text = await render("en", { status: SubscriptionStatus.INCOMPLETE });
    expect(text).toContain("ends by itself within a day");
  });
});
