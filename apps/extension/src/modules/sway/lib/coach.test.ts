import { describe, expect, it } from "vitest";

import { coach } from "./coach";

import type { Conversation, Message } from "./storage";

const at = (h: number) => new Date(2026, 10, 1, h).toISOString();

const chat = (id: string, messages: Message[]): Conversation => ({
  matchId: id,
  name: `M${id}`,
  messages,
  updatedAt: Number(id),
});

const codes = (list: Conversation[]) => coach(list).map((n) => n.code);

describe("coach", () => {
  it("stays quiet without enough data", () => {
    expect(coach([chat("1", [{ role: "me", content: "hey" }])])).toEqual([]);
  });

  it("spots weak openers and double texting", () => {
    const ghosted = Array.from({ length: 6 }, (_, i) =>
      chat(String(i), [
        { role: "me", content: "hey" },
        { role: "me", content: "hello?" },
        { role: "me", content: "you there?" },
      ]),
    );
    const list = codes(ghosted);
    expect(list).toContain("openersWeak");
    expect(list).toContain("doubleText");
  });

  it("sees long messages and slow replies, and long chats", () => {
    const long =
      "so yesterday I went to this amazing place downtown with friends and";
    const chats = Array.from({ length: 4 }, (_, i) =>
      chat(
        String(i),
        Array.from({ length: 20 }, (_, k): Message =>
          k % 2
            ? { role: "me", content: long, sentAt: at(k + 13) }
            : { role: "them", content: "nice", sentAt: at(k) },
        ),
      ),
    );
    const list = codes(chats);
    expect(list).toContain("longer");
    expect(list).toContain("slow");
    expect(list).toContain("deep");
    expect(list).toContain("askSooner");
  });

  it("praises asks that work and names the best way", () => {
    const yes = (id: string) => ({
      ...chat(id, [
        { role: "me", content: "what's your snap?" },
        { role: "them", content: "add me on snap @lina" },
      ]),
      askedFor: { way: "snapchat" as const, at: 0 },
    });
    const notes = coach([yes("1"), yes("2"), yes("3")]);
    expect(notes).toContainEqual({
      code: "bestWay",
      good: true,
      way: "snapchat",
    });
    expect(notes.map((n) => n.code)).toContain("closer");
  });
});
