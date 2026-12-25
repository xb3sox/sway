// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { storage } from "~/modules/yovlo/lib/storage";

import { AiSetup } from "./ai-setup";

import type { Root } from "react-dom/client";

const { cloud, draft } = vi.hoisted(() => ({
  cloud: vi.fn<() => Promise<Response>>(),
  draft: vi.fn<() => Promise<Response>>(),
}));
// The site, mocked: tests never call the real server.
vi.mock("~/lib/api", () => ({
  api: { yovlo: { cloud: { $get: cloud }, draft: { $post: draft } } },
}));
vi.mock("~/lib/auth", () => ({
  authClient: {
    getSession: () => Promise.resolve({ user: { id: "user-1" } }),
    useSession: () => ({
      data: { user: { id: "user-1", name: "Sam", email: "sam@example.com" } },
      isPending: false,
      error: null,
    }),
  },
}));
vi.mock(
  "~/modules/yovlo/lib/secrets",
  () => import("~/modules/yovlo/lib/secrets.fake"),
);
// Text is its key, so a test never depends on the wording.
vi.mock("~/modules/yovlo/lib/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/modules/yovlo/lib/hooks")>()),
  useT: () => ({ t: (key: string) => key, locale: "en", rtl: false }),
}));

let root: Root | undefined;
let view: HTMLElement;

const show = async () => {
  const container = document.createElement("div");
  view = container;
  root = createRoot(container);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await act(async () =>
    root?.render(
      <QueryClientProvider client={client}>
        <AiSetup />
      </QueryClientProvider>,
    ),
  );
  // Lets the settings and the plan answer land and render.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  return container.textContent;
};

describe("YOVLO Cloud in the AI list", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("chrome", fakeBrowser);
    cloud.mockReset();
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    vi.unstubAllGlobals();
  });

  it("is left out while nobody can buy it", async () => {
    cloud.mockResolvedValue(
      Response.json({ plan: "free", cloudAi: false, plusOnSale: false }),
    );
    const text = await show();
    expect(text).toContain("settings.ai.ollama");
    expect(text).not.toContain("settings.ai.cloud");
  });

  it.each([
    ["Plus is on sale", { plan: "free", cloudAi: false, plusOnSale: true }],
    ["the plan has it", { plan: "premium", cloudAi: true, plusOnSale: false }],
  ])("is listed when %s", async (_, answer) => {
    cloud.mockResolvedValue(Response.json(answer));
    expect(await show()).toContain("settings.ai.cloud");
  });

  it("is listed with free drafts, and has no Test that would take one", async () => {
    await storage.setFreeConsent("user-1");
    cloud.mockResolvedValue(
      Response.json({ plan: "free", cloudAi: false, freeDrafts: 20 }),
    );
    expect(await show()).toContain("settings.ai.cloud");
    await act(async () =>
      view.querySelector<HTMLElement>('[aria-controls="ai-cloud"]')?.click(),
    );
    const row = view.querySelector("#ai-cloud");
    expect(row?.textContent).toContain("ai.freeLeft");
    expect(row?.textContent).not.toContain("settings.test");
  });

  it("stays listed for someone who already picked it", async () => {
    await fakeBrowser.storage.local.set({ settings: { aiProvider: "cloud" } });
    cloud.mockResolvedValue(
      Response.json({ plan: "free", cloudAi: false, plusOnSale: false }),
    );
    expect(await show()).toContain("settings.ai.cloud");
  });
});

/** Opens the Cloud row and presses its Test button. */
const testCloud = async () => {
  await storage.setCloudConsent("user-1");
  await storage.setCloudAi(true);
  await storage.setCloudAiFor("user-1");
  // Picked, so the row stays listed once Cloud is off.
  await storage.setSettings({ aiProvider: "cloud" });
  // No plan answer: the panel writes nothing over what the test sets off.
  cloud.mockRejectedValue(new TypeError("offline"));
  await show();
  await act(async () =>
    view.querySelector<HTMLElement>('[aria-controls="ai-cloud"]')?.click(),
  );
  expect(await storage.getCloudAi()).toBe(true);
  await act(async () => {
    [...view.querySelectorAll("#ai-cloud button")]
      .find((button) => button.textContent === "settings.test")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  return view.textContent;
};

describe("testing YOVLO Cloud", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("chrome", fakeBrowser);
    vi.stubGlobal("location", { protocol: "chrome-extension:" });
    cloud.mockReset();
    draft.mockReset();
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    vi.unstubAllGlobals();
  });

  it.each([
    ["our outage keeps Cloud on", 503, "ai.err.cloud", true],
    ["an ended plan turns Cloud off", 403, "ai.err.plan", false],
  ])("%s", async (_, status, message, allowed) => {
    draft.mockResolvedValue(Response.json({}, { status }));
    expect(await testCloud()).toContain(message);
    expect(await storage.getCloudAi()).toBe(allowed);
  });

  it("an AI that is set up and fails is not called missing", async () => {
    draft.mockResolvedValue(Response.json({}, { status: 503 }));
    const text = await testCloud();
    expect(text).toContain("ai.err.unknown");
    expect(text).not.toContain("ai.none");
  });
});
