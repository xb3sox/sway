import { describe, expect, it } from "vitest";

import { readReplyOptions } from "../reply-options";

describe("reply options", () => {
  it.each([
    ["the asked format", '{"options":["a","b","c"]}', ["a", "b", "c"]],
    ["words around it", 'Sure!\n{"options":["a"]}', ["a"]],
    ["a bare list", '["a","b"]', ["a", "b"]],
    ["a cut-off list", '{"options":["a \\"b\\"","c","d', ['a "b"', "c"]],
    ["a list without its end", '{"options":["a","b"', ["a", "b"]],
    ["one message", "How was the hike?", ["How was the hike?"]],
    ["one message in Arabic", "كيف كانت الرحلة؟", ["كيف كانت الرحلة؟"]],
    ["one ending in an emoji", "that sounds fun 😄", ["that sounds fun 😄"]],
  ])("reads %s", (_, raw, expected) => {
    expect(readReplyOptions(raw)).toEqual(expected);
  });

  it.each([
    ["nothing", " "],
    ["a list cut off in the first one", '{"options":["How was the'],
    ["quotes that end a text early", '{"options":["say "hi" to her","b"]}'],
    ["another object", '{"error":"Too long."}'],
    ["options that are no texts", '{"options":[1,null,""]}'],
    ["a cut-off message", "How was the"],
    ["several lines", "How was it?\nWhere was it?"],
    ["an introduction", "Here are three options!"],
    ["a label", "Playful: how was it?"],
    ["a refusal", "I’m sorry, I can’t help with that."],
    ["a refusal in Spanish", "Lo siento, no puedo ayudarte."],
    ["a refusal in Arabic", "عذرًا، لا يمكنني ذلك."],
    ["an essay", `${"word ".repeat(80)}end.`],
  ])("finds none in %s", (_, raw) => {
    expect(readReplyOptions(raw)).toEqual([]);
  });
});
