import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { withTriage } from "./analyze";
import { nextAutoChat } from "./auto-draft";
import { updateBadge } from "./badge";
import { nextMoves } from "./learn";
import { clearedKey } from "./meetup";
import { runOutboxOp } from "./outbox";
import { boxState, isResting, movesOf, outOf, wordsOf } from "./sends";
import { MODES, storage, toSnapshot } from "./storage";

import type { BoxState } from "./sends";
import type { Conversation, Message } from "./storage";

vi.mock("./secrets", () => import("./secrets.fake"));

const NOW = new Date(2026, 11, 24, 10, 0).getTime();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const A = "Hi there";
const B = "Option B";
const them = (content: string): Message => ({ role: "them", content });
const OLD = them("Older");
const HI = them("Hi, how are you?");
const done = () => Promise.resolve();

const chat = (more: Partial<Conversation> = {}): Conversation => ({
  matchId: "lea",
  name: "Lea",
  messages: [HI],
  updatedAt: NOW - HOUR,
  draft: { text: A, at: NOW - HOUR, options: [A, B] },
  ...more,
});

const lea = async () => withTriage((await storage.getConversations())[0]!);
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const sync = (...messages: Message[]) =>
  storage.updateConversations(() => [chat({ messages })]);

const tap = (text: string) =>
  runOutboxOp({
    kind: "enqueue",
    entry: { id: crypto.randomUUID(), matchId: "lea", text, at: Date.now() },
    now: Date.now(),
  });
/** The Tinder tab types the queued Send. */
const typeIt = async () => {
  const ref = (await storage.getOutbox())!;
  await runOutboxOp({ kind: "claim", ref });
  return ref;
};
/** Your Send: typed, seen in Tinder, logged. */
const byHand = async (text: string) => {
  await tap(text);
  const ref = await typeIt();
  await storage.markSent(await lea(), false, "panel", "asis");
  await runOutboxOp({ kind: "replace", ref, next: null });
};
const handUnsure = async (text: string) => {
  await tap(text);
  await typeIt();
  later(MINUTE);
};
const auto = async (text: string) => {
  const { messages } = await lea();
  // The page shows more of the chat than the panel has read.
  const older = messages.length ? Array.from({ length: 30 }, () => OLD) : [];
  return runOutboxOp({
    kind: "autoClaim",
    claim: { matchId: "lea", text, tab: "t" },
    send: { thread: [...older, ...messages] },
  });
};
const byAuto = async (text: string) => {
  await auto(text);
  await storage.markSent(await lea(), false, "auto");
};
/** Autopilot submitted it and never saw it land. */
const autoUnsure = async (text: string) => {
  await auto(text);
  await runOutboxOp({
    kind: "autoRelease",
    claim: { matchId: "lea", text, tab: "t" },
    typed: true,
  });
  later(MINUTE);
};

const SENT: [string, (text: string) => Promise<unknown>, BoxState][] = [
  ["sent by hand", byHand, "sent"],
  ["sent by Autopilot", byAuto, "sent"],
  ["sent by hand, unsure", handUnsure, "unsure"],
  ["sent by Autopilot, unsure", autoUnsure, "unsure"],
];

/** What happens next, and how the words that went out read then. */
const EVENTS: [
  string,
  (text: string) => unknown,
  /** From "sent", and from "unsure". */
  { sent: BoxState; unsure: BoxState },
][] = [
  ["nothing", () => undefined, { sent: "sent", unsure: "unsure" }],
  ["9 minutes", () => later(9 * MINUTE), { sent: "sent", unsure: "unsure" }],
  [
    "11 minutes",
    () => later(11 * MINUTE),
    { sent: "unsure", unsure: "unsure" },
  ],
  ["3 hours", () => later(3 * HOUR), { sent: "unsure", unsure: "unsure" }],
  [
    "a sync with nothing new",
    () => sync(HI),
    { sent: "sent", unsure: "unsure" },
  ],
  [
    "synced",
    (text) => sync(HI, { role: "me", content: text }),
    { sent: "draft", unsure: "draft" },
  ],
  [
    "a newer message from them",
    () => sync(HI, { role: "them", content: "Hello?" }),
    { sent: "draft", unsure: "draft" },
  ],
  [
    "a newer message of yours",
    () => sync(HI, { role: "me", content: "Typed in Tinder" }),
    { sent: "draft", unsure: "draft" },
  ],
  [
    "a tap on Send in a second panel",
    (text) => tap(text),
    { sent: "sent", unsure: "unsure" },
  ],
  [
    "I checked the chat",
    (text) => runOutboxOp({ kind: "checked", matchId: "lea", text }),
    { sent: "draft", unsure: "draft" },
  ],
];

const box = async (text: string) =>
  boxState(text, await lea(), await storage.getSendLog());

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  fakeBrowser.reset();
  await runOutboxOp({ kind: "wipe" });
  await storage.updateConversations(() => [chat()]);
});

describe.each(SENT)("%s", (_, send, state) => {
  describe.each([
    ["the first draft", A],
    ["another option", B],
    ["your own words", "Good morning"],
  ])("%s", (__, text) => {
    it.each(EVENTS)("then %s", async (___, event, after) => {
      await send(text);
      expect(await box(text)).toBe(state);
      await event(text);
      const now = after[state === "sent" ? "sent" : "unsure"];
      // All of it is read from storage: a reopened or second panel agrees.
      expect(await box(text)).toBe(now);
      // Changed words are always a new draft.
      expect(await box(`${text}!`)).toBe("draft");
      const isDraft = now === "draft";
      const [c, log] = [await lea(), await storage.getSendLog()];
      expect(outOf(c, log)?.state ?? "draft").toBe(now);
      // Today and the badge: a chat with a message out is no next move.
      expect(movesOf([c], log)).toEqual(isDraft ? nextMoves([c]) : []);
      // Never the same words twice while they are out, from any panel.
      if (!isDraft) expect(await tap(text)).toBe(false);
    });
  });

  it("frees the chat for the next draft after three replies", async () => {
    await storage.updateConversations(() => [chat({ messages: [] })]);
    await send("Hey you");
    await sync(
      { role: "me", content: "Hey you" },
      them("Hey!"),
      them("Nice profile"),
      them("Coffee sometime?"),
    );
    expect(outOf(await lea(), await storage.getSendLog())).toBeNull();
    expect(movesOf([await lea()], await storage.getSendLog())).toHaveLength(1);
  });

  it("offers the words again after the check", async () => {
    await send(B);
    await runOutboxOp({ kind: "checked", matchId: "lea", text: B });
    expect(wordsOf(await lea(), await storage.getSendLog())?.text).toBe(B);
  });

  it("keeps the pause between two sends", async () => {
    await send(A);
    if (state === "sent")
      expect(isResting(await storage.getSendLog(), await lea(), "panel")).toBe(
        true,
      );
    expect(await auto("Something new")).toBe(false);
  });

  it("is gone with Delete all, and never synced", async () => {
    await send("Good morning");
    const snapshot = toSnapshot(
      null,
      [await lea()],
      await storage.getActivity(),
    );
    expect(JSON.stringify(snapshot)).not.toContain("Good morning");
    await runOutboxOp({ kind: "wipe" });
    expect(await storage.getSends()).toEqual({});
  });
});

describe("Autopilot and a message that may be out", () => {
  const settings = { actions: MODES.autopilot, autoTo: "both" } as const;
  /** The chat Autopilot would open next. */
  const next = async () => {
    const { sends, outbox, activity } = await storage.getSendLog();
    const list = await storage.getConversations();
    return nextAutoChat(list, settings, activity, Date.now(), outbox, sends)
      ?.matchId;
  };
  const NEW = "love it, who do you listen to most?";
  const draftNew = () =>
    storage.updateConversations((list) =>
      list.map((c) =>
        withTriage({
          ...c,
          draft: { text: NEW, at: Date.now(), cleared: clearedKey(c, NEW) },
        }),
      ),
    );

  it.each(SENT)("waits after a message %s, then goes on", async (_, send) => {
    await draftNew();
    expect(await next()).toBe("lea");
    await send(B);
    later(3 * HOUR);
    await draftNew();
    expect(await next()).toBeUndefined();
    expect(await auto(NEW)).toBe(false);
    // They wrote: whatever happened to it, the chat goes on.
    await sync(HI, them("Hello?"));
    await draftNew();
    expect(await next()).toBe("lea");
    expect(await auto(NEW)).toBe(true);
  });

  it("sends nothing until the chat moves on or the user checked", async () => {
    await autoUnsure(A);
    later(3 * HOUR);
    expect(await auto(A)).toBe(false);
    expect(await auto("Other words")).toBe(false);
    await runOutboxOp({ kind: "checked", matchId: "lea", text: A });
    // Checked frees it for the user; Autopilot never types it again.
    expect(await auto(A)).toBe(false);
    expect(await auto("Other words")).toBe(true);
  });

  it("is not logged as sent", async () => {
    await autoUnsure(A);
    expect(await storage.getActivity()).toEqual([]);
  });

  it("is free again when Tinder surely refused it", async () => {
    await auto(A);
    await runOutboxOp({
      kind: "autoRelease",
      claim: { matchId: "lea", text: A, tab: "t" },
      typed: true,
      refused: true,
    });
    expect(await box(A)).toBe("draft");
  });
});

it("a Send nobody picked up is a draft again", async () => {
  await tap(A);
  expect(await box(A)).toBe("sending");
  later(MINUTE);
  expect(await box(A)).toBe("draft");
});

it("a message sent before this version is not a draft either", async () => {
  await storage.updateConversations(() => [chat({ autoTried: [A] })]);
  await storage.markSent(await lea(), false, "auto");
  later(3 * HOUR);
  expect(await box(A)).toBe("unsure");
  await runOutboxOp({ kind: "checked", matchId: "lea", text: A });
  expect(await box(A)).toBe("draft");
});

describe("an older message nobody saw land", () => {
  it("stays out when its last words are also earlier in the chat", async () => {
    await sync(them("ok"), them("Where?"), them("ok"));
    await tap(A);
    // The page had only read the end of the chat when typing started.
    const ref = (await storage.getOutbox())!;
    await runOutboxOp({ kind: "claim", ref, thread: [them("ok")] });
    expect(await box(A)).toBe("sending");
    later(MINUTE);
    expect(await box(A)).toBe("unsure");
  });

  it("stays out after many more sends in the same chat", async () => {
    const texts = Array.from({ length: 12 }, (_, i) => `Message ${i}`);
    for (const text of texts) {
      await byHand(text);
      later(11 * MINUTE);
    }
    for (const text of texts) expect(await box(text)).toBe("unsure");
  });

  it("stays out when it is from before this version and another is sent", async () => {
    await storage.updateConversations(() => [chat({ autoTried: [A] })]);
    await storage.markSent(await lea(), false, "auto");
    later(11 * MINUTE);
    await tap(B);
    expect(await box(A)).toBe("unsure");
    const ref = await typeIt();
    expect(await box(A)).toBe("unsure");
    await storage.markSent(await lea(), false, "panel", "asis");
    await runOutboxOp({ kind: "replace", ref, next: null });
    expect(await box(A)).toBe("unsure");
    expect(await box(B)).toBe("sent");
    await runOutboxOp({ kind: "checked", matchId: "lea", text: A });
    expect(await box(A)).toBe("draft");
    expect(await box(B)).toBe("sent");
  });

  it("a Send that failed is still a draft once another is sent", async () => {
    await tap(A);
    const ref = await typeIt();
    const failed = { ...(await storage.getOutbox())!, failed: true };
    await runOutboxOp({ kind: "replace", ref, next: failed });
    await byHand(B);
    expect(await box(A)).toBe("draft");
    expect(await box(B)).toBe("sent");
  });
});

describe("a Send while the page has read less than the panel", () => {
  const where: Message = { role: "me", content: "where?" };

  it.each<[string, Message[], Message[]]>([
    [
      "only a word said before",
      [them("ok"), where, them("here")],
      [them("ok")],
    ],
    ["all but the last", [HI, where, them("here")], [HI, where]],
    ["nothing yet", [HI, where, them("here")], []],
  ])("cannot go out twice: %s", async (_, synced, thread) => {
    await sync(...synced);
    await tap(A);
    const ref = (await storage.getOutbox())!;
    await runOutboxOp({ kind: "claim", ref, thread });
    later(MINUTE);
    expect(await box(A)).toBe("unsure");
    expect(await tap(A)).toBe(false);
  });
});

const sentIn = async () => Object.keys(await storage.getSends()).toSorted();

describe("what is kept of old chats", () => {
  const mia = (messages: Message[]) => chat({ matchId: "mia", messages });

  it("goes a day after the chat moved on, at the next send anywhere", async () => {
    await byHand(A);
    const mine = [HI, { role: "me", content: A } as const];
    await storage.updateConversations(() => [chat({ messages: mine })]);
    const next = async () => {
      await storage.updateConversations((list) => [...list, mia([HI])]);
      const claim = { matchId: "mia", text: B, tab: "t" };
      expect(await runOutboxOp({ kind: "autoClaim", claim })).toBe(true);
    };
    later(25 * HOUR);
    await next();
    expect(await sentIn()).toEqual(["mia"]);
  });

  it("stays while the message may still be out", async () => {
    await byHand(A);
    later(25 * HOUR);
    await storage.updateConversations((list) => [...list, mia([HI])]);
    const claim = { matchId: "mia", text: B, tab: "t" };
    expect(await runOutboxOp({ kind: "autoClaim", claim })).toBe(true);
    expect(await sentIn()).toEqual(["lea", "mia"]);
    expect(await box(A)).toBe("unsure");
  });
});

describe("the toolbar badge", () => {
  const setBadgeText = vi.fn<(badge: { text: string }) => Promise<void>>();
  const badge = async () => {
    await updateBadge();
    return setBadgeText.mock.lastCall?.[0].text;
  };
  beforeEach(() => {
    setBadgeText.mockReset().mockResolvedValue();
    vi.stubGlobal("chrome", {
      action: {
        setBadgeText,
        setBadgeTextColor: done,
        setBadgeBackgroundColor: done,
      },
      alarms: { create: done },
    });
  });

  it.each(SENT)("does not count a chat %s", async (_, send) => {
    expect(await badge()).toBe("1");
    await send(B);
    expect(await badge()).toBe("");
    later(3 * HOUR);
    expect(await badge()).toBe("");
    await sync(HI, { role: "me", content: B }, HI);
    expect(await badge()).toBe("1");
  });
});
