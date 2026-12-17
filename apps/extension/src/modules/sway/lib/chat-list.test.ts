import { beforeEach, describe, expect, it } from "vitest";

import {
  chatListStore,
  countByFilter,
  filterChats,
  matchesQuery,
  normalizeName,
} from "./chat-list";

import type { Conversation, TriageCategory } from "./storage";

const chat = (name: string, category?: TriageCategory): Conversation => ({
  matchId: name,
  name,
  messages: [],
  updatedAt: 0,
  triage: category ? { category, reason: "", at: 0 } : undefined,
});

const chats = [
  chat("José", "needs_reply"),
  chat("Ana", "awaiting"),
  chat("Anabel", "needs_reply"),
  chat("Lucía", "stale"),
  chat("أحمد", "flagged"),
];

describe("normalizeName", () => {
  it("ignores case", () => {
    expect(normalizeName("ANA")).toBe("ana");
  });

  it("strips Spanish accents", () => {
    expect(normalizeName("José Lucía")).toBe("jose lucia");
  });

  it("strips tashkeel and tatweel and unifies alef", () => {
    expect(normalizeName("أَحْمَد")).toBe(normalizeName("احمد"));
    expect(normalizeName("إيمان")).toBe(normalizeName("ايمان"));
    expect(normalizeName("آمنة")).toBe(normalizeName("امنة"));
    expect(normalizeName("محـمد")).toBe("محمد");
  });
});

describe("matchesQuery", () => {
  it("matches case-insensitively anywhere in the name", () => {
    expect(matchesQuery("Anabel", "NAB")).toBe(true);
    expect(matchesQuery("Anabel", "zz")).toBe(false);
  });

  it("matches without accents", () => {
    expect(matchesQuery("José", "jose")).toBe(true);
    expect(matchesQuery("Jose", "josé")).toBe(true);
  });

  it("matches Arabic alef variants", () => {
    expect(matchesQuery("أحمد", "احمد")).toBe(true);
    expect(matchesQuery("احمد", "أحمد")).toBe(true);
  });

  it("trims whitespace and matches everything when empty", () => {
    expect(matchesQuery("Ana", "  ana  ")).toBe(true);
    expect(matchesQuery("Ana", "")).toBe(true);
    expect(matchesQuery("Ana", "   ")).toBe(true);
  });
});

describe("filterChats", () => {
  it("returns everything for all and an empty query", () => {
    expect(filterChats(chats, { filter: "all", query: "" })).toHaveLength(5);
  });

  it("combines filter and query", () => {
    const names = filterChats(chats, { filter: "yourTurn", query: "ana" }).map(
      (c) => c.name,
    );
    expect(names).toEqual(["Anabel"]);
  });

  it("applies the query across filters", () => {
    expect(
      filterChats(chats, { filter: "all", query: "ana" }).map((c) => c.name),
    ).toEqual(["Ana", "Anabel"]);
  });
});

describe("countByFilter", () => {
  it("counts chats matching the search per filter", () => {
    expect(countByFilter(chats, "")).toEqual({
      all: 5,
      yourTurn: 2,
      waiting: 1,
      quiet: 1,
      scam: 1,
    });
    expect(countByFilter(chats, "ana")).toEqual({
      all: 2,
      yourTurn: 1,
      waiting: 1,
      quiet: 0,
      scam: 0,
    });
  });
});

describe("chatListStore", () => {
  beforeEach(() => chatListStore.reset());

  it("keeps state and notifies", () => {
    let calls = 0;
    const off = chatListStore.subscribe(() => calls++);
    chatListStore.set({ query: "ana", filter: "waiting" });
    expect(chatListStore.get()).toEqual({ query: "ana", filter: "waiting" });
    expect(calls).toBe(1);
    chatListStore.set({ query: "ana" });
    expect(calls).toBe(1);
    off();
  });

  it("returns a stable snapshot until it changes", () => {
    expect(chatListStore.get()).toBe(chatListStore.get());
  });

  it("resets to defaults", () => {
    chatListStore.set({ query: "x", filter: "scam" });
    chatListStore.reset();
    expect(chatListStore.get()).toEqual({ query: "", filter: "all" });
  });
});
