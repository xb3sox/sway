import { describe, expect, it } from "vitest";

import { momentOf } from "./ai";
import { learnStyle, memoryPrompt } from "./learn";

import type { Conversation, Message } from "./storage";

const thread = (
  id: string,
  mine: string[],
  extra: Partial<Conversation> = {},
): Conversation => ({
  matchId: id,
  name: `M${id}`,
  messages: mine.flatMap((content): Message[] => [
    { role: "them", content: "and you?" },
    { role: "me", content },
  ]),
  updatedAt: Number(id),
  ...extra,
});

describe("learnStyle", () => {
  const chats = [
    thread("1", [
      "haha yeah wallah that's wild",
      "haha no way, where was that?",
      "lol fair",
    ]),
    thread("2", [
      "wallah i'm still at work, you?",
      "haha same, what are you up to tonight?",
      "wallah that's the best coffee in town",
    ]),
  ];

  it("learns casing, laugh, questions and favorite words from every chat", () => {
    const style = learnStyle(chats)!;
    expect(style.sample).toBe(6);
    expect(style.lowercaseShare).toBe(1);
    expect(style.laugh).toBe("haha");
    expect(style.questionShare).toBe(0.5);
    expect(style.words).toContain("wallah");
    // One example per chat, newest chat first; very short ones say little.
    expect(style.examples).toEqual([
      "wallah that's the best coffee in town",
      "haha no way, where was that?",
    ]);
  });

  it("tells the model the habits", () => {
    const prompt = memoryPrompt(chats, "en");
    expect(prompt).toContain("starts messages in lowercase");
    expect(prompt).toContain('laughs with "haha"');
    expect(prompt).toContain("often asks a question back");
    expect(prompt).toContain("wallah");
  });

  it("waits for a few messages before guessing", () => {
    expect(learnStyle([thread("1", ["hi", "ok"])])).toBeNull();
  });
});

describe("momentOf", () => {
  const friday = new Date(2026, 10, 20, 23, 30); // Fri 20 Nov 2026, 11:30 PM

  it("knows the day, the hour and the weekend", () => {
    const moment = momentOf(thread("1", ["hey"]), friday);
    expect(moment).toContain("Friday");
    expect(moment).toContain("late at night");
    expect(moment).toContain("weekend");
  });

  it("notices a late reply and a planned date", () => {
    const c: Conversation = {
      ...thread("1", []),
      messages: [
        {
          role: "them",
          content: "so?",
          sentAt: new Date(2026, 10, 17, 20).toISOString(),
        },
      ],
      date: {
        stage: "confirmed",
        at: 0,
        when: new Date(2026, 10, 21, 16).toISOString(),
        place: "Bateel",
      },
    };
    const moment = momentOf(c, friday);
    expect(moment).toContain("3 days old");
    expect(moment).toContain("Saturday");
    expect(moment).toContain("Bateel");
  });
});
