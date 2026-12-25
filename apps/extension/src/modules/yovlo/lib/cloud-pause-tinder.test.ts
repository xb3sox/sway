import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { Message, onMessage } from "~/lib/messaging";

import { chatResult, runNetwork } from "./llm";
import { storage } from "./storage";

const post = vi.hoisted(() => vi.fn<() => Promise<Response>>());

vi.mock("~/lib/api", () => ({ api: { yovlo: { draft: { $post: post } } } }));
vi.mock("~/lib/auth", () => ({
  authClient: {
    getSession: () => Promise.resolve({ user: { id: "user-1" } }),
  },
}));
vi.mock("./secrets", () => import("./secrets.fake"));

const auto = () => chatResult({ system: "s", prompt: "p", auto: true });

/**
 * Automatic drafting runs on Tinder's page, where Cloud goes through the
 * background: the real messaging layer must carry the reason back.
 */
describe("a Cloud outage seen from Tinder's page", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.stubGlobal("chrome", fakeBrowser);
    vi.stubGlobal("location", { protocol: "https:" });
    post.mockImplementation(() =>
      Promise.resolve(Response.json({}, { status: 503 })),
    );
    await storage.setSettings({ aiProvider: "cloud" });
    await storage.setCloudAi(true);
    await storage.setCloudConsent("user-1");
  });

  it("pauses automatic drafting", async () => {
    // What the background's handler does.
    onMessage(Message.AI_CHAT, async ({ data }) =>
      runNetwork(data.provider, data, await storage.getSettings()),
    );
    expect((await auto()).error).toBe("cloud");
    expect(await storage.getCloudPause()).not.toBeNull();
    expect((await auto()).error).toBe("cloud");
    expect(post).toHaveBeenCalledTimes(1);
  });
});
