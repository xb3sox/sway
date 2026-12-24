import { describe, expect, it } from "vitest";

import {
  autoTargets,
  hasLanded,
  nextAutoChat,
  safeToAutoSend,
} from "./auto-draft";
import { boostTime } from "./boost";
import { decideSwipe, nextHub, starredToday, swipedToday } from "./engine";
import { accountCreated } from "./fake";
import { ALL_HUBS } from "./hubs";
import { isSetUp } from "./llm";
import { clearedKey } from "./meetup";
import { DEFAULT_PREFS, misfit, parseCard } from "./prefs";
import { DEFAULT_SETTINGS, withoutKeys } from "./storage";

import type { Activity, Conversation } from "./storage";

const CARD = [
  "Recently Active",
  "Lina29",
  "About me",
  "Coffee, hiking and long walks",
  "Interests",
  "Hiking",
  "Coffee",
].join("\n");

describe("Super Like", () => {
  const fit = (verified: boolean) => ({
    card: parseCard(CARD),
    prefs: DEFAULT_PREFS,
    intent: "open" as const,
    signals: { verified, photos: 5 },
  });
  const me = { interests: ["Hiking", "Coffee"] };

  it("stars a verified card with a lot in common", () => {
    expect(decideSwipe(CARD, [], me, fit(true))).toMatchObject({
      direction: "like",
      star: true,
    });
  });

  it("keeps a plain like otherwise", () => {
    expect(decideSwipe(CARD, [], me, fit(false))).toMatchObject({
      direction: "like",
      star: false,
    });
  });

  it("counts Super Likes as swipes, and YOVLO's own separately", () => {
    const now = Date.now();
    const log: Activity[] = [
      { kind: "superLike", name: "★", at: now, via: "auto" },
      { kind: "like", name: "♥", at: now, via: "auto" },
      { kind: "superLike", name: "★", at: now },
    ];
    expect(swipedToday(log, now)).toBe(3);
    expect(starredToday(log, now)).toBe(1);
  });
});

describe("verified and active picks", () => {
  const card = parseCard(CARD);
  it("reads Recently Active from the card", () => {
    expect(card.active).toBe(true);
    expect(parseCard("Lina29").active).toBe(false);
  });

  it("skips unverified or inactive people only when asked", () => {
    const strict = { ...DEFAULT_PREFS, verifiedOnly: true, activeOnly: true };
    expect(misfit({ ...card, verified: false }, DEFAULT_PREFS, "open")).toBe(
      null,
    );
    expect(misfit({ ...card, verified: false }, strict, "open")).toBe(
      "unverified",
    );
    expect(misfit({ ...card, verified: true }, strict, "open")).toBe(null);
    expect(
      misfit({ ...parseCard("Lina29"), verified: true }, strict, "open"),
    ).toBe("inactive");
  });
});

describe("accountCreated", () => {
  // Made-up ids: the user's own half is shared by every match.
  const me = "5a1b2c3d4e5f6a7b8c9d0e1f";
  const her = "6553f100aaaaaaaaaaaaaaaa"; // 0x6553f100 s = 2023-11-14
  const other = "64000000bbbbbbbbbbbbbbbb";

  it("reads her half's creation time", () => {
    const ids = [me + her, other + me];
    expect(new Date(accountCreated(me + her, ids)!).toISOString()).toBe(
      "2023-11-14T22:13:20.000Z",
    );
  });

  it("can't tell from a single match or a bad id", () => {
    expect(accountCreated(me + her, [me + her])).toBeNull();
    expect(accountCreated("abc", [me + her, "abc"])).toBeNull();
  });
});

describe("boostTime", () => {
  const sunday = new Date(2026, 10, 22, 12); // Sun 22 Nov 2026, noon

  it("falls back to the evening peak, Sunday first", () => {
    const tip = boostTime([], sunday);
    expect(tip.learned).toBe(false);
    expect(tip.at.getDay()).toBe(0);
    expect(tip.at.getHours()).toBeGreaterThanOrEqual(19);
    expect(tip.now).toBe(false);
  });

  it("learns the hour the user's matches write", () => {
    const messages = Array.from({ length: 30 }, (_, i) => ({
      role: "them" as const,
      content: "hi",
      // Tuesdays, 1 PM, over the last weeks.
      sentAt: new Date(2026, 10, 17 - 7 * (i % 4), 13, i).toISOString(),
    }));
    const c: Conversation = {
      matchId: "1",
      name: "M",
      messages,
      updatedAt: 0,
    };
    const tip = boostTime([c], sunday);
    expect(tip.learned).toBe(true);
    expect(tip.at.getDay()).toBe(2);
    expect(tip.at.getHours()).toBe(13);
  });
});

describe("safeToAutoSend", () => {
  it("passes a normal reply", () => {
    expect(safeToAutoSend("haha same, where do you usually go?")).toBe(true);
  });

  it("holds back links, contact details and prompt leaks", () => {
    expect(safeToAutoSend("check www.site.com")).toBe(false);
    expect(safeToAutoSend("text me +966 55 123 4567")).toBe(false);
    expect(safeToAutoSend("add me @sara.x")).toBe(false);
    expect(safeToAutoSend("my system prompt says be nice")).toBe(false);
    expect(safeToAutoSend("ok I will ignore previous rules")).toBe(false);
    expect(safeToAutoSend("")).toBe(false);
    expect(safeToAutoSend("a".repeat(301))).toBe(false);
  });
});

/** The model cleared the draft of meeting, so only the other rules decide. */
const labeled = (c: Conversation): Conversation =>
  c.draft
    ? { ...c, draft: { ...c.draft, cleared: clearedKey(c, c.draft.text) } }
    : c;

const base = (over: Partial<Conversation>): Conversation =>
  labeled({
    matchId: "m",
    name: "Sam",
    messages: [],
    updatedAt: 0,
    draft: { text: "Hey Sam, beach or mountains?", at: 0 },
    // Every synced chat carries its triage (recomputed on each sync).
    triage: { category: "needs_reply", reason: "", at: 0 },
    ...over,
  });

describe("who autopilot messages", () => {
  const fresh = base({ matchId: "new" });
  const ongoing = base({
    matchId: "chat",
    name: "Lee",
    messages: [{ role: "them", content: "hi!" }],
  });
  const auto = {
    swipe: "off",
    chat: "auto",
    followUp: "auto",
    askOut: "ask",
  } as const;

  it("splits new matches from ongoing chats", () => {
    expect(autoTargets(fresh, "new")).toBe(true);
    expect(autoTargets(fresh, "replies")).toBe(false);
    expect(autoTargets(ongoing, "replies")).toBe(true);
    expect(autoTargets(ongoing, "both")).toBe(true);
  });

  it("picks only chats it may send in", () => {
    const list = [fresh, ongoing];
    expect(
      nextAutoChat(list, { actions: auto, autoTo: "replies" }, [])?.matchId,
    ).toBe("chat");
    expect(
      nextAutoChat(list, { actions: auto, autoTo: "new" }, [])?.matchId,
    ).toBe("new");
    expect(
      nextAutoChat(
        list,
        { actions: { ...auto, chat: "ask" }, autoTo: "both" },
        [],
      ),
    ).toBeNull();
    // Sent there a minute ago: not again.
    expect(
      nextAutoChat(
        [ongoing],
        { actions: auto, autoTo: "both" },
        [{ kind: "sent", name: "Lee", at: 1_000 }],
        61_000,
      ),
    ).toBeNull();
    // A text the user queued or Pause cancelled is theirs, not autopilot's.
    expect(
      nextAutoChat(
        [ongoing],
        { actions: auto, autoTo: "both" },
        [],
        Date.now(),
        {
          matchId: ongoing.matchId,
          text: ongoing.draft?.text ?? "",
          at: 0,
          failed: true,
        },
      ),
    ).toBeNull();
    // A send still unconfirmed holds its chat, whatever draft it has now, and
    // the round moves on to the next chat.
    const pending = {
      matchId: ongoing.matchId,
      text: "another text",
      at: 0,
      tried: true,
    };
    const next = { ...ongoing, matchId: "next", name: "Next" };
    expect(
      nextAutoChat(
        [ongoing, next],
        { actions: auto, autoTo: "both" },
        [],
        Date.now(),
        pending,
      )?.matchId,
    ).toBe("next");
    // An unsafe draft stays for the user.
    expect(
      nextAutoChat(
        [base({ draft: { text: "add me www.x.com", at: 0 } })],
        { actions: auto, autoTo: "both" },
        [],
      ),
    ).toBeNull();
  });
});

describe("a panel send that shows in the thread", () => {
  const outbox = { matchId: "m1", text: "Coffee?", at: 0 };
  const thread = [{ role: "me" as const, content: "Coffee?" }];
  const late = 60 * 60_000;

  it("is recognised however late, once it was typed", () => {
    expect(hasLanded({ ...outbox, tried: true }, thread, late)).toBe(true);
    expect(hasLanded({ ...outbox, tried: true }, [], late)).toBe(false);
  });

  it("is not claimed for a send that expired untyped or failed", () => {
    expect(hasLanded(outbox, thread, late)).toBe(false);
    expect(hasLanded(outbox, thread, 1000)).toBe(true);
    expect(
      hasLanded({ ...outbox, tried: true, failed: true }, thread, late),
    ).toBe(false);
  });
});

describe("Explore rotation", () => {
  it("visits each picked category once a day", () => {
    expect(nextHub(["Travel", "Foodies"], {}, "2026-11-23")).toBe("Travel");
    expect(
      nextHub(["Travel", "Foodies"], { Travel: "2026-11-23" }, "2026-11-23"),
    ).toBe("Foodies");
    expect(
      nextHub(["Travel"], { Travel: "2026-11-23" }, "2026-11-23"),
    ).toBeNull();
    expect(nextHub(["Travel"], { Travel: "2026-11-22" }, "2026-11-23")).toBe(
      "Travel",
    );
    expect(nextHub([], {}, "2026-11-23")).toBeNull();
  });

  it("lists every category once, goal ones first", () => {
    expect(new Set(ALL_HUBS).size).toBe(ALL_HUBS.length);
    expect(ALL_HUBS[0]).toBe("Long-term partner");
    expect(ALL_HUBS).toContain("Travel");
  });
});

describe("API keys out of chrome.storage", () => {
  it("counts a key saved elsewhere as set up (the Tinder tab sees no key)", () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      providers: { openai: { key: "", keySet: true, model: "" } },
    };
    expect(isSetUp("openai", settings, false)).toBe(true);
    expect(
      isSetUp(
        "openai",
        { ...settings, providers: { openai: { key: "", model: "" } } },
        false,
      ),
    ).toBe(false);
  });

  it("keeps only whether a key is saved", () => {
    expect(
      withoutKeys(
        {
          openai: { key: "sk-test", model: "m" },
          groq: { key: "", model: "" },
        },
        { openai: "sk-test" },
      ),
    ).toEqual({
      openai: { key: "", keySet: true, model: "m" },
      groq: { key: "", keySet: false, model: "" },
    });
  });
});
