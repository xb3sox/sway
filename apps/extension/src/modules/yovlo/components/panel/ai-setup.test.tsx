// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { AiSetup } from "./ai-setup";

import type { Root } from "react-dom/client";

const { cloud } = vi.hoisted(() => ({
  cloud: vi.fn<() => Promise<Response>>(),
}));
// The site, mocked: tests never call the real server.
vi.mock("~/lib/api", () => ({ api: { yovlo: { cloud: { $get: cloud } } } }));
vi.mock("~/lib/auth", () => ({
  authClient: {
    useSession: () => ({
      data: { user: { id: "user-1", name: "Sam", email: "sam@example.com" } },
      isPending: false,
      error: null,
    }),
  },
}));
// Text is its key, so a test never depends on the wording.
vi.mock("~/modules/yovlo/lib/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("~/modules/yovlo/lib/hooks")>()),
  useT: () => ({ t: (key: string) => key, locale: "en", rtl: false }),
}));

let root: Root | undefined;

const show = async () => {
  const container = document.createElement("div");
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

  it("stays listed for someone who already picked it", async () => {
    await fakeBrowser.storage.local.set({ settings: { aiProvider: "cloud" } });
    cloud.mockResolvedValue(
      Response.json({ plan: "free", cloudAi: false, plusOnSale: false }),
    );
    expect(await show()).toContain("settings.ai.cloud");
  });
});
