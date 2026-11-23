import { describe, expect, it } from "vitest";

import { safeToAutoSend } from "./auto-draft";
import { boostTime } from "./boost";
import { decideSwipe, starredToday, swipedToday } from "./engine";
import { accountCreated } from "./fake";
import { DEFAULT_PREFS, misfit, parseCard } from "./prefs";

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

  it("counts Super Likes as swipes, and SWAY's own separately", () => {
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
