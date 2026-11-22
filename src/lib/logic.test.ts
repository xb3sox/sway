import { describe, expect, it } from "vitest";

import { detectFlags, triageConversation, withTriage } from "./analyze";
import { decideSwipe } from "./engine";
import { mergeMessages, mergeThread } from "./tinder-sync";

import type { Message } from "./storage";

const me = (content: string, sentAt?: string): Message => ({ role: "me", content, sentAt });
const them = (content: string, sentAt?: string): Message => ({ role: "them", content, sentAt });
const NOW = Date.parse("2026-11-22T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

describe("detectFlags", () => {
  it.each([
    ["call me 0501234567", "phone number"],
    ["+971 50 123 4567", "phone number"],
    ["رقمي ٠٥٠١٢٣٤٥٦٧", "phone number"],
    ["add me on snap @lily22", "snapchat push"],
    ["let's talk on telegram @x", "telegram push"],
    ["I do bitcoin trading signals", "crypto talk"],
    ["check https://bit.ly/abc", "external link"],
  ])("flags %s", (text, marker) => {
    expect(detectFlags(text)).toContain(marker);
  });

  it.each([
    "free on 2026-07-15?",
    "I'm 28 and 175cm",
    "running v1.2.3.4",
    "I love snapping photos",
    "hey how was your week",
  ])("does not flag %s", (text) => {
    expect(detectFlags(text)).toEqual([]);
  });
});

describe("triageConversation", () => {
  const triage = (messages: Message[]) =>
    triageConversation({ name: "Sam", messages }, [], NOW).category;

  it("new match needs an opener", () => expect(triage([])).toBe("needs_reply"));
  it("their turn needs a reply", () => expect(triage([me("hi"), them("hey!")])).toBe("needs_reply"));
  it("fresh wait is awaiting", () => expect(triage([them("a"), them("b"), me("c", daysAgo(1))])).toBe("awaiting"));
  it("engaged + quiet 4 days is stale", () =>
    expect(triage([them("a"), them("b"), me("c", daysAgo(4))])).toBe("stale"));
  it("never engaged + quiet 11 days is dead", () =>
    expect(triage([me("hi"), me("hello?", daysAgo(11))])).toBe("dead"));
  it("unknown age counts as fresh", () => expect(triage([them("a"), them("b"), me("c")])).toBe("awaiting"));
  it("flags win", () =>
    expect(triageConversation({ name: "Sam", messages: [them("x")] }, ["crypto talk"], NOW).category).toBe("flagged"));
  it("withTriage flags only the last inbound message", () => {
    const c = withTriage({ matchId: "1", name: "Sam", updatedAt: 0, messages: [them("0501234567"), them("ok see you")] }, NOW);
    expect(c.flags).toBeUndefined();
  });
});

describe("mergeMessages", () => {
  it("appends the new tail by overlap and keeps repeats", () => {
    const stored = [me("lol"), them("haha")];
    const visible = [them("haha"), me("x"), them("haha")];
    expect(mergeMessages(stored, visible).map((m) => m.content)).toEqual(["lol", "haha", "x", "haha"]);
  });
  it("no change when the window is already stored", () => {
    const stored = [me("a"), them("b"), me("c")];
    expect(mergeMessages(stored, [them("b")])).toBe(stored);
  });
  it("takes a superset window (scrolled up)", () => {
    expect(mergeMessages([them("b")], [me("a"), them("b")]).length).toBe(2);
  });
});

describe("mergeThread", () => {
  const base = { matchId: "1", name: "Sam", updatedAt: 1, messages: [them("hi")], draft: { text: "hey", at: 1 } };
  it("drops the draft when new messages arrive", () => {
    expect(mergeThread(base, base, [them("hi"), them("you there?")], NOW).draft).toBeUndefined();
  });
  it("keeps the draft when nothing changed", () => {
    expect(mergeThread(base, base, [them("hi")], NOW).draft?.text).toBe("hey");
  });
});

describe("decideSwipe", () => {
  const goal = { text: "find someone into hiking", targetDates: 1, deadline: "", createdAt: 0 };
  it("passes on a boundary, even a short one", () =>
    expect(decideSwipe("Loves to smoke weed", ["weed"], null).direction).toBe("pass"));
  it("likes and labels a goal match", () =>
    expect(decideSwipe("Weekend hiking addict", [], goal).label).toContain("hiking"));
  it("likes by default", () => expect(decideSwipe("hello", [], null).direction).toBe("like"));
});

describe("tinderMatchId", () => {
  it("keeps the full 48-char match id (two user ids)", async () => {
    const { tinderMatchId } = await import("./tinder");
    const id = "614d3af97781dd0100876a90697fd15741aac4855a9ce68f";
    expect(tinderMatchId(`https://tinder.com/app/messages/${id}`)).toBe(id);
  });
});

describe("mergeMessages head overlap", () => {
  it("prepends older messages when the window ends inside the stored head", () => {
    expect(mergeMessages([them("b"), me("c")], [me("a"), them("b")]).map((m) => m.content)).toEqual(["a", "b", "c"]);
  });
});
