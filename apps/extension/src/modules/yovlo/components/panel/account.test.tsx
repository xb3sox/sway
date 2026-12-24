// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { storage } from "~/modules/yovlo/lib/storage";

import { AccountCard, UpgradePrompt } from "./account";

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
      </QueryClientProvider>,
    ),
  );
  // Lets the plan answer land and render.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  return {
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
