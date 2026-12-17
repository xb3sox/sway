import { describe, expect, it } from "vitest";

import { groupMatches } from "./matches-view";

import type { Conversation } from "./storage";

const match = (
  matchId: string,
  updatedAt: number,
  draft?: string,
): Conversation => ({
  matchId,
  name: `Name ${matchId}`,
  messages: [],
  updatedAt,
  ...(draft ? { draft: { text: draft, at: updatedAt } } : {}),
});

describe("groupMatches", () => {
  it("returns two empty groups for no matches", () => {
    expect(groupMatches([])).toEqual({ ready: [], sayHi: [] });
  });

  it("puts matches with a draft in ready and the rest in sayHi", () => {
    const { ready, sayHi } = groupMatches([
      match("a", 1),
      match("b", 2, "Hi Noor"),
      match("c", 3),
    ]);
    expect(ready.map((c) => c.matchId)).toEqual(["b"]);
    expect(sayHi.map((c) => c.matchId)).toEqual(["c", "a"]);
  });

  it("orders each group newest first by updatedAt", () => {
    const { ready, sayHi } = groupMatches([
      match("old", 10, "x"),
      match("new", 30, "y"),
      match("mid", 20, "z"),
      match("s1", 5),
      match("s2", 50),
    ]);
    expect(ready.map((c) => c.matchId)).toEqual(["new", "mid", "old"]);
    expect(sayHi.map((c) => c.matchId)).toEqual(["s2", "s1"]);
  });

  it("does not change the input order", () => {
    const input = [match("a", 1), match("b", 2)];
    groupMatches(input);
    expect(input.map((c) => c.matchId)).toEqual(["a", "b"]);
  });
});
