// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { storage } from "~/modules/yovlo/lib/storage";

import { AccountCard, UpgradePrompt } from "./account";
import { CloudConsent } from "./consent";

import type { Root } from "react-dom/client";

const { state, cloud } = vi.hoisted(() => ({
  state: {
    user: null as { id: string; name: string; email: string } | null,
  },
  cloud: vi.fn<() => Promise<Response>>(),
}));
// The site, mocked: tests never call the real server.
vi.mock("~/lib/api", () => ({ api: { yovlo: { cloud: { $get: cloud } } } }));
vi.mock("~/lib/auth", () => ({
  authClient: {
    useSession: () => ({
      data: state.user ? { user: state.user } : null,
      isPending: false,
      error: null,
    }),
    signOut: vi.fn<() => Promise<void>>(),
  },
}));
// Text is its key, so a test never depends on the wording.
vi.mock("~/modules/yovlo/lib/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/modules/yovlo/lib/hooks")>()),
  useT: () => ({ t: (key: string) => key, locale: "en", rtl: false }),
}));

const USER = { id: "user-1", name: "Sam", email: "sam@example.com" };
const PROMPT = /account\.(upgrade|plusPerks)/;

let root: Root | undefined;

/** Mounts both places that can offer Plus and returns their text and links. */
const show = async () => {
  const container = document.createElement("div");
  root = createRoot(container);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <AccountCard />
        <UpgradePrompt />
        <CloudConsent />
      </QueryClientProvider>,
    ),
  );
  // Lets the plan answer land and render.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  return {
    toggle: container.querySelector<HTMLElement>('[role="switch"]'),
    text: container.textContent,
    links: [...container.querySelectorAll("a")].map((a) =>
      a.getAttribute("href"),
    ),
  };
};

describe("Plus prompt in the panel", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    state.user = USER;
    cloud.mockReset();
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    vi.unstubAllGlobals();
  });

  it("shows the trial and Upgrade once Plus is on sale", async () => {
    cloud.mockResolvedValue(
      Response.json({ plan: "free", cloudAi: false, plusOnSale: true }),
    );
    const { text, links } = await show();
    expect(text).toMatch(PROMPT);
    expect(links.some((href) => href?.endsWith("/pricing"))).toBe(true);
  });

  it.each([
    ["Plus is off", { plan: "free", cloudAi: false, plusOnSale: false }],
    ["an older server does not say", { plan: "free", cloudAi: false }],
  ])("hides both when %s", async (_, answer) => {
    cloud.mockResolvedValue(Response.json(answer));
    const { text, links } = await show();
    expect(text).toContain("account.free");
    expect(text).not.toMatch(PROMPT);
    expect(links).toEqual([]);
  });

  it("hides both when the plan check fails", async () => {
    cloud.mockRejectedValue(new Error("offline"));
    const { text } = await show();
    expect(text).toContain("account.signOut");
    expect(text).not.toMatch(PROMPT);
  });

  it("hides both when signed out", async () => {
    state.user = null;
    const { text } = await show();
    expect(text).toContain("account.signIn");
    expect(text).not.toMatch(PROMPT);
  });

  it.each([true, false])(
    "sends someone past due to billing, not to Upgrade (Plus on sale: %s)",
    async (plusOnSale) => {
      cloud.mockResolvedValue(
        Response.json({
          plan: "free",
          cloudAi: false,
          plusOnSale,
          hasOpenSubscription: true,
        }),
      );
      const { text, links } = await show();
      expect(text).toContain("account.manage");
      expect(text).not.toMatch(PROMPT);
      expect(links).toEqual([
        expect.stringMatching(/\/dashboard\/settings\/billing$/),
      ]);
    },
  );

  it("keeps Manage for people who already pay while Plus is off", async () => {
    cloud.mockResolvedValue(
      Response.json({ plan: "premium", cloudAi: true, plusOnSale: false }),
    );
    const { text, links } = await show();
    expect(text).toContain("account.manage");
    expect(text).not.toMatch(PROMPT);
    expect(
      links.some((href) => href?.endsWith("/dashboard/settings/billing")),
    ).toBe(true);
  });

  it("a refused draft asks for the plan again, so an ended one is known", async () => {
    cloud.mockResolvedValue(Response.json({ plan: "premium", cloudAi: true }));
    await show();
    expect(await storage.getCloudAi()).toBe(true);

    cloud.mockResolvedValue(Response.json({ plan: "free", cloudAi: false }));
    cloud.mockClear();
    // What drafting does when the server refuses (llm.ts).
    await act(async () => {
      await storage.setCloudAi(false);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(cloud).toHaveBeenCalled();
    expect(await storage.getCloudAi()).toBe(false);
  });
});

const press = (toggle: HTMLElement | null) =>
  act(async () => {
    toggle?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

describe("free Cloud drafts in the panel", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    state.user = USER;
    cloud.mockReset();
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    vi.unstubAllGlobals();
  });
  const answers = (more: Record<string, unknown>) =>
    cloud.mockResolvedValue(
      Response.json({
        plan: "free",
        cloudAi: false,
        plusOnSale: false,
        ...more,
      }),
    );

  it("says how many are left, and keeps Cloud off until switched on", async () => {
    answers({ freeDrafts: 20 });
    const { text, toggle } = await show();
    expect(text).toContain("ai.freeLeft");
    expect(toggle?.getAttribute("aria-checked")).toBe("false");
    expect(await storage.getFreeDrafts()).toBe(20);
    expect(await storage.getFreeConsent()).toBeNull();

    await press(toggle);
    expect(await storage.getFreeConsent()).toBe(USER.id);
    // The plan's own opt-in, which Autopilot goes by, stays off.
    expect(await storage.getCloudConsent()).toBeNull();

    await press(toggle);
    expect(await storage.getFreeConsent()).toBeNull();
  });

  it("says nothing of them while the plan check is on its way", async () => {
    await storage.setCloudAiFor(USER.id);
    await storage.setFreeDrafts(20);
    cloud.mockReturnValue(new Promise(() => undefined));
    const { text, toggle } = await show();
    expect(text).not.toMatch(/ai\.free|useCloudPlan/);
    expect(toggle?.getAttribute("aria-disabled")).toBe("true");
  });

  it("offline, keeps the last count", async () => {
    await storage.setCloudAiFor(USER.id);
    await storage.setFreeDrafts(20);
    cloud.mockRejectedValue(new TypeError("offline"));
    expect((await show()).text).toContain("ai.freeLeft");
  });

  it("a plan bought later starts with Cloud off", async () => {
    await storage.setFreeConsent(USER.id);
    answers({ plan: "premium", cloudAi: true, freeDrafts: 12 });
    const { text, toggle } = await show();
    expect(text).not.toContain("ai.freeLeft");
    expect(toggle?.getAttribute("aria-checked")).toBe("false");
    await press(toggle);
    expect(await storage.getCloudConsent()).toBe(USER.id);
  });

  it("with none left, says so and locks the switch", async () => {
    answers({ freeDrafts: 0 });
    const { text, toggle } = await show();
    expect(text).toContain("ai.freeUsed");
    expect(toggle?.getAttribute("aria-disabled")).toBe("true");
  });

  it.each([
    ["an older server", {}],
    ["an account that gets none", { freeDrafts: null }],
  ])("offers nothing for %s", async (_, more) => {
    await storage.setFreeDrafts(5);
    answers(more);
    const { text, toggle } = await show();
    expect(text).not.toMatch(/ai\.free/);
    expect(toggle?.getAttribute("aria-disabled")).toBe("true");
    expect(await storage.getFreeDrafts()).toBeNull();
  });

  it("another account starts opted out", async () => {
    await storage.setFreeConsent("someone-else");
    answers({ freeDrafts: 20 });
    await show();
    expect(await storage.getFreeConsent()).toBeNull();
  });
});
