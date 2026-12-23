import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { draftFor, isSlop } from "./ai";
import { safeToAutoSend } from "./auto-draft";
import { chatResult } from "./llm";

import type * as Llm from "./llm";
import type { Conversation } from "./storage";

// Settings here are written as the panel/background (extension pages).
vi.mock("./secrets", () => import("./secrets.fake"));
vi.mock("./llm", async (original) => ({
  ...(await original<typeof Llm>()),
  chatResult: vi.fn<typeof Llm.chatResult>(),
}));

const chat: Conversation = {
  matchId: "m1",
  name: "Sam",
  messages: [
    { role: "me", content: "hey" },
    { role: "them", content: "Hey, how was your weekend?" },
  ],
  updatedAt: Date.now(),
};

const answers = (...texts: string[]) => {
  for (const text of texts)
    vi.mocked(chatResult).mockResolvedValueOnce({ text });
};
const optionsJson = (...options: string[]) => JSON.stringify({ options });
const write = () => draftFor(chat, "auto", undefined, true, "flirty");

describe("a model that copies the answer format instead of writing", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.mocked(chatResult).mockReset();
  });

  it.each([
    ["the words", ["first", "second", "third"]],
    ["the numbers", ["1", "2", "3"]],
    ["the angle names", ["Direct", "Playful", "Warm"]],
  ])("never shows %s: asks again for one real reply", async (_, copied) => {
    answers(optionsJson(...copied), "pretty lazy, yours?");
    const draft = await write();
    expect(draft.text).toBe("pretty lazy, yours?");
    expect(draft.options).toBeUndefined();
  });

  it("shows no reply, and says why, when it only ever copies", async () => {
    answers(optionsJson("first", "second"), "first", "1");
    expect(await write()).toMatchObject({ text: "", error: "unusable" });
  });

  it("keeps the real replies next to a copied one", async () => {
    answers(optionsJson("first", "pretty lazy, yours?", "slept a lot haha"));
    const draft = await write();
    expect(draft.text).toBe("pretty lazy, yours?");
    expect(draft.options).toEqual(["pretty lazy, yours?", "slept a lot haha"]);
  });

  it("gives the model no sample reply it could copy", async () => {
    answers(
      optionsJson("pretty lazy, yours?", "slept a lot haha", "ok and you?"),
    );
    await write();
    const { system } = vi.mocked(chatResult).mock.calls[0]![0];
    expect(system).not.toMatch(/"first"|\["|\b1\)/);
  });
});

describe("placeholder replies", () => {
  it.each([
    "first",
    "Second.",
    "3",
    "2)",
    "option 1",
    "Reply 2",
    "...",
    "{}",
    "primero",
    "الأول",
    "الخيار 2",
    "١",
    "الخيار ٢",
    "الخيار الأول",
    "First option",
    "second reply",
    "one",
    "primera opción",
  ])("%s is not a message", (text) => {
    expect(isSlop(text)).toBe(true);
    expect(safeToAutoSend(text)).toBe(false);
  });

  it.each([
    "ok",
    "haha",
    "yes!",
    "7pm?",
    "first time trying it?",
    "the second one, easily",
    "تمام",
    "أول مرة تجربها؟",
    "claro",
    "😂",
    "🇪🇸",
    "8pm",
    "one more?",
  ])("%s is a message", (text) => {
    expect(isSlop(text)).toBe(false);
    expect(safeToAutoSend(text)).toBe(true);
  });
});
