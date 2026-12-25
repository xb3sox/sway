// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { AUTO_HOLD_MS, sendTick } from "./auto-draft";
import { checkDone } from "./checked.fake";
import { clearedKey } from "./meetup";
import { runOutboxOp } from "./outbox";
import { boxState } from "./sends";
import { MODES, storage } from "./storage";

import type { OutboxOp } from "./outbox";
import type { Conversation, Message } from "./storage";

vi.mock("./secrets", () => import("./secrets.fake"));
vi.mock("~/lib/messaging", () => ({
  Message: { OUTBOX: "outbox" },
  // As the background does it.
  sendMessage: (_: string, op: OutboxOp) => runOutboxOp(op),
}));

const ID = "0123456789abcdef01234567";
const TEXT = "love it, who do you listen to most?";
const messages: Message[] = [{ role: "them", content: "I like jazz, you?" }];
const c: Conversation = {
  matchId: ID,
  name: "Sam",
  messages,
  draft: { text: TEXT, at: 0, cleared: clearedKey({ messages }, TEXT) },
  triage: { category: "needs_reply", reason: "", at: 0 },
  updatedAt: 0,
};

const article = (role: Message["role"], text: string) =>
  `<div role="article">${role === "me" ? '<strong class="Hidden">You</strong>' : ""}<div class="msg msgBackground--${role === "me" ? "sent" : "received"}"><span class="text">${text}</span></div></div>`;
const arrives = (role: Message["role"], text: string) =>
  document
    .querySelector("ol")!
    .insertAdjacentHTML("beforeend", article(role, text));

/** Autopilot's 10-second window for this text is over: the next tick sends. */
const ready = async () => {
  vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
  await sendTick(document);
  expect((await storage.getAutoHold())?.text).toBe(TEXT);
  vi.setSystemTime(Date.now() + AUTO_HOLD_MS);
};

describe("a message that arrives just before autopilot sends", () => {
  const click = vi.fn<() => void>();

  beforeEach(async () => {
    vi.useRealTimers();
    fakeBrowser.reset();
    click.mockReset();
    vi.stubGlobal("location", {
      href: `https://tinder.com/app/messages/${ID}`,
      protocol: "https:",
    });
    document.body.innerHTML = `<nav aria-label="Sam"></nav><ol aria-label="Conversation">${article("them", "I like jazz, you?")}</ol><form><textarea></textarea><button type="submit">Send</button></form>`;
    Object.defineProperty(document, "hidden", {
      value: false,
      configurable: true,
    });
    document.querySelector("button")!.addEventListener("click", (e) => {
      e.preventDefault();
      click();
      arrives("me", TEXT);
    });
    // The background remembers who typed a text: forget the last test's.
    await runOutboxOp({ kind: "wipe" });
    await storage.setSettings({ actions: MODES.autopilot });
    await checkDone();
    await storage.setAutoRegion(true);
    await storage.updateConversations(() => [c]);
  });

  it("sends when the chat is as it was", async () => {
    await ready();
    await sendTick(document);
    expect(click).toHaveBeenCalledOnce();
  });

  it("never sends by itself where that is not offered", async () => {
    await storage.setAutoRegion(false);
    for (let i = 0; i < 3; i += 1) {
      vi.useFakeTimers({ now: Date.now() + AUTO_HOLD_MS, toFake: ["Date"] });
      await sendTick(document);
    }
    expect(await storage.getAutoHold()).toBeNull();
    expect(click).not.toHaveBeenCalled();
  });

  it("stops a waiting message when the country's answer turns to no", async () => {
    await ready();
    await storage.setAutoRegion(false);
    await sendTick(document);
    expect(click).not.toHaveBeenCalled();
  });

  it.each([
    ["the country's answer", () => storage.setAutoRegion(false)],
    [
      "the emergency stop",
      () => storage.setKillSwitches({ automation: false, photos: true }),
    ],
  ])(
    "never clicks when %s turns to no while Send is still disabled",
    async (_, stop) => {
      await ready();
      const button = document.querySelector("button")!;
      button.disabled = true;
      const sent = sendTick(document);
      setTimeout(() => void stop(), 400);
      setTimeout(() => (button.disabled = false), 900);
      await sent;
      expect(click).not.toHaveBeenCalled();
      // Taken back whole: nothing half-typed, and free to send later.
      expect(document.querySelector("textarea")!.value).toBe("");
      expect((await storage.getConversations())[0]?.autoTried ?? []).toEqual(
        [],
      );
    },
    15_000,
  );

  it("still clicks for the user's own Send when the answer is no", async () => {
    await runOutboxOp({
      kind: "enqueue",
      entry: { id: "1", matchId: ID, text: TEXT, at: Date.now() },
      now: Date.now(),
    });
    const button = document.querySelector("button")!;
    button.disabled = true;
    const sent = sendTick(document);
    setTimeout(() => {
      void storage.setAutoRegion(false);
      void storage.setKillSwitches({ automation: false, photos: true });
    }, 400);
    setTimeout(() => (button.disabled = false), 900);
    await sent;
    expect(click).toHaveBeenCalledOnce();
  }, 15_000);

  it("waits for the check asked for by a Resume; the user's own Send doesn't", async () => {
    await ready();
    await storage.setAutomation({ paused: true });
    await storage.setAutomation({ paused: false });
    for (let i = 0; i < 3; i += 1) {
      vi.setSystemTime(Date.now() + AUTO_HOLD_MS);
      await sendTick(document);
    }
    expect(click).not.toHaveBeenCalled();

    await runOutboxOp({
      kind: "enqueue",
      entry: { id: "1", matchId: ID, text: TEXT, at: Date.now() },
      now: Date.now(),
    });
    await sendTick(document);
    expect(click).toHaveBeenCalledOnce();
  });

  it("keeps a send it never saw as unsure, and logs it once it shows", async () => {
    // Tinder takes the text and shows nothing.
    const button = document.querySelector("button")!;
    const mute = button.cloneNode(true) as HTMLButtonElement;
    mute.addEventListener("click", (e) => {
      e.preventDefault();
      click();
      document.querySelector("textarea")!.value = "";
    });
    button.replaceWith(mute);
    await ready();
    await sendTick(document);
    expect(click).toHaveBeenCalledOnce();
    expect(await storage.getActivity()).toEqual([]);
    const state = async () =>
      boxState(
        TEXT,
        (await storage.getConversations())[0]!,
        await storage.getSendLog(),
      );
    vi.setSystemTime(Date.now() + 3 * 3_600_000);
    expect(await state()).toBe("unsure");
    await sendTick(document);
    await sendTick(document);
    expect(click).toHaveBeenCalledOnce();

    arrives("me", TEXT);
    await sendTick(document);
    await sendTick(document);
    expect(await storage.getActivity()).toMatchObject([
      { kind: "sent", via: "auto", matchId: ID },
    ]);
  }, 20_000);

  it("types nothing when the page already shows a newer message", async () => {
    await ready();
    arrives("them", "actually, are you free tonight?");
    await sendTick(document);
    expect(click).not.toHaveBeenCalled();
    expect(document.querySelector("textarea")!.value).toBe("");
  });

  it("takes the text back when one lands before the click", async () => {
    await ready();
    document.querySelector("button")!.disabled = true;
    document.querySelector("textarea")!.addEventListener("input", () => {
      if (document.querySelector("textarea")!.value === TEXT)
        arrives("them", "actually, are you free tonight?");
    });
    await sendTick(document);
    expect(click).not.toHaveBeenCalled();
    expect(document.querySelector("textarea")!.value).toBe("");
  });
});
