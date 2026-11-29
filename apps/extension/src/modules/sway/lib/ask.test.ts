import { describe, expect, it } from "vitest";

import { withTriage } from "./analyze";
import { askStats, bestWay } from "./ask";

import type { Conversation, Message } from "./storage";

const chat = (
  id: string,
  theirs: string[],
  extra: Partial<Conversation> = {},
): Conversation => ({
  matchId: id,
  name: `M${id}`,
  messages: theirs.flatMap((content): Message[] => [
    { role: "me", content: "hey" },
    { role: "them", content },
  ]),
  updatedAt: Number(id),
  ...extra,
});

const asked = (way: "date" | "number" | "snapchat" | "instagram") => ({
  askedFor: { way, at: 0 },
});

describe("bestWay", () => {
  it("follows the match's hint first", () => {
    const c = chat("1", ["i'm more on snap tbh"]);
    expect(bestWay(c, [c], "date")).toEqual({
      way: "snapchat",
      why: "mentioned",
    });
  });

  it("skips the date when the match isn't ready to meet", () => {
    const c = chat("1", ["let's get to know each other first"]);
    expect(bestWay(c, [c], "date")).toEqual({
      way: "snapchat",
      why: "hesitant",
    });
  });

  it("learns what works for the user after a few asks", () => {
    const history = [
      chat("2", ["sure"], asked("date")),
      chat("3", ["maybe"], asked("date")),
      chat("4", ["here: 0551234567"], asked("number")),
      chat("5", ["0559876543 text me"], asked("number")),
      chat("6", ["+966 55 111 2222"], asked("number")),
    ];
    const c = chat("1", ["haha that's fun"]);
    expect(askStats(history).number).toEqual({ asked: 3, yes: 3 });
    expect(bestWay(c, history, "date")).toEqual({
      way: "number",
      why: "works",
    });
  });

  // Any gender of match: masculine, feminine and neutral Arabic forms.
  it.each([
    ["مو جاهز اقابل احد الحين"],
    ["مو جاهزة للقاء"],
    ["مب مستعد"],
    ["مش مستعدة نطلع الحين"],
    ["ماني جاهز"],
    ["مو جاهزة الحين"],
    ["مب جاهز لسه"],
    ["مو جاهزة إني أقابلك"],
    ["مو جاهزة أشوفك"],
    ["مش مستعد اننا نشوف بعض"],
    ["خلينا نتعرف على بعض اول"],
  ])("reads %s as not ready to meet", (text) => {
    const c = chat("1", [text]);
    expect(bestWay(c, [c], "date")).toEqual({
      way: "snapchat",
      why: "hesitant",
    });
  });

  it("reads 'not ready' at the end of an earlier message", () => {
    const c = chat("1", ["مو جاهزة", "هههه اوكي"]);
    expect(bestWay(c, [c], "date").why).toBe("hesitant");
  });

  it.each([["اتصلي علي"], ["ممكن تتصل علي؟"], ["تقدري تتصلي بي"]])(
    "reads %s as asking for the number",
    (text) => {
      const c = chat("1", [text]);
      expect(bestWay(c, [c], "date")).toEqual({
        way: "number",
        why: "mentioned",
      });
    },
  );

  it.each([
    ["خلينا نتعرف على بعض على القهوة بكرة"],
    ["راسليني هنا"],
    ["راسلني هنا"],
    ["اتصل علي أخوي امس"],
    ["اتصلي عليه وشوفي"],
    ["لا تتصلي علي"],
    ["لااتصلي علي"],
    ["مش جاهز للامتحان بكرة"],
  ])("keeps the date for %s", (text) => {
    const c = chat("1", [text]);
    expect(bestWay(c, [c], "date")).toEqual({ way: "date", why: "default" });
  });

  it("keeps the user's own choice without data", () => {
    const c = chat("1", ["haha that's fun"]);
    expect(bestWay(c, [c], "instagram")).toEqual({
      way: "instagram",
      why: "default",
    });
  });
});

describe("withTriage after an ask", () => {
  it("doesn't flag the contact the user asked for", () => {
    const reply = ["sure, add me on snap @sara.k"];
    expect(withTriage(chat("1", reply)).flags).toEqual(["snapchat"]);
    expect(
      withTriage(chat("1", reply, asked("snapchat"))).flags,
    ).toBeUndefined();
  });

  it("judges their later messages again", () => {
    const c = chat(
      "1",
      ["add me on snap @sara.k", "also add my other snap @promo_deals"],
      asked("snapchat"),
    );
    expect(withTriage(c).flags).toEqual(["snapchat"]);
  });

  it("still flags anything else", () => {
    const c = chat("1", ["join me on telegram @sara_k"], asked("snapchat"));
    expect(withTriage(c).flags).toEqual(["telegram"]);
  });
});
