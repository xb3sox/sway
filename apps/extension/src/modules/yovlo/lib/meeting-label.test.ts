import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import {
  autoDraftTick,
  autoText,
  nextAutoChat,
  waitsForPlan,
} from "./auto-draft";
import { chatResult } from "./llm";
import { MODES, countSince, storage, toSnapshot } from "./storage";
import { mergeThread } from "./tinder-sync";

import type * as Llm from "./llm";
import type { Actions, Conversation } from "./storage";

// Settings here are written as the panel/background (extension pages).
vi.mock("./secrets", () => import("./secrets.fake"));
vi.mock("./llm", async (original) => ({
  ...(await original<typeof Llm>()),
  chatResult: vi.fn<typeof Llm.chatResult>(),
}));

const chat = (theirs = "I like jazz, you?"): Conversation => ({
  matchId: "m1",
  name: "Sam",
  messages: [
    { role: "me", content: "hey" },
    { role: "them", content: theirs },
  ],
  // Notes up to date: the only AI call is the draft.
  insight: {
    summary: "",
    interests: [],
    vibe: "",
    dateIdeas: [],
    redFlags: [],
    messages: 2,
    at: 0,
  },
  triage: { category: "needs_reply", reason: "", at: 0 },
  updatedAt: Date.now(),
});
const autopilot = { actions: MODES.autopilot, autoTo: "both" } as const;
const send = (c: Conversation, settings = autopilot) => [
  autoText(c, settings, false, false),
  nextAutoChat([c], settings, [])?.draft?.text ?? null,
];

/** One automatic drafting pass with a fake model; the chat it leaves. */
const draftWith = async (
  answer: string,
  theirs?: string,
  actions: Actions = MODES.autopilot,
) => {
  vi.mocked(chatResult).mockResolvedValue({ text: answer });
  await storage.setSettings({ actions });
  await storage.updateConversations(() => [chat(theirs)]);
  await autoDraftTick();
  const [c] = await storage.getConversations();
  return c!;
};
const answer = (message: string, meeting: unknown) =>
  JSON.stringify({ message, meeting });
const ORDINARY = "love it, who do you listen to most?";

describe("the model's own word on meeting", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.mocked(chatResult).mockReset();
    vi.stubGlobal("document", { hidden: false });
  });

  it("sends an ordinary reply it clears, for one AI call", async () => {
    const c = await draftWith(answer(ORDINARY, "no"));
    expect(c.draft?.text).toBe(ORDINARY);
    expect(send(c)).toEqual([ORDINARY, ORDINARY]);
    expect(waitsForPlan(c, autopilot)).toBe(false);
    expect(chatResult).toHaveBeenCalledTimes(1);
  });

  it("waits on a hint the word rules miss", async () => {
    const hint = "so, east side or west side of town for tacos?";
    const c = await draftWith(answer("your neck of the woods or mine?", "yes"));
    expect(send(c)).toEqual([null, null]);
    expect(waitsForPlan(c, autopilot)).toBe(true);
    const other = await draftWith(answer("your neighborhood or mine?", "yes"));
    expect(other.draft?.text).toBe("your neighborhood or mine?");
    expect(send(other)).toEqual([null, null]);
    expect(send(await draftWith(answer(ORDINARY, "yes"), hint))[0]).toBeNull();
  });

  it("waits when it says no but the word rules disagree", async () => {
    const c = await draftWith(answer("drink friday at 8?", "no"));
    expect(send(c)).toEqual([null, null]);
  });

  it.each([
    ["no field", JSON.stringify({ message: ORDINARY })],
    ["plain text", ORDINARY],
    ["an empty field", answer(ORDINARY, "")],
    ["another word", answer(ORDINARY, "no, but maybe later")],
    ["a null", answer(ORDINARY, null)],
    ["a list", answer(ORDINARY, ["no"])],
    ["a copied choice", answer(ORDINARY, "yes/no")],
    ["both", `{"message":"${ORDINARY}","meeting":"yes","meeting":"no"}`],
    [
      "both, one escaped",
      `{"message":"${ORDINARY}","meeting":"yes","meetin\\u0067":"no"}`,
    ],
    ["single quotes", `{'message': '${ORDINARY}', 'meeting': 'no'}`],
    ["another key", `{"message":"${ORDINARY}","tone":"warm","meeting":"no"`],
    ["a second thought", `${answer(ORDINARY, "no")} Actually, meeting: yes`],
    ["broken JSON", `{"message":"${ORDINARY}","meeting":"no"`],
    ["a text field", `${ORDINARY} "meeting": "no"`],
    ["two answers", `${answer(ORDINARY, "no")} ${answer(ORDINARY, "yes")}`],
    ["lines", `message: ${ORDINARY}\nmeeting: no`],
  ])("waits on %s, says why, and shows only the message", async (_, raw) => {
    const c = await draftWith(raw);
    expect(c.draft?.text).toBe(ORDINARY);
    expect(send(c)).toEqual([null, null]);
    expect(waitsForPlan(c, autopilot)).toBe(true);
    expect(chatResult).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["code fences", `\`\`\`json\n${answer(ORDINARY, "no")}\n\`\`\``],
    ["extra words", `Sure, here it is: ${answer(ORDINARY, "No")} Enjoy!`],
    ["a real false", answer(ORDINARY, false)],
    ["another key", JSON.stringify({ reply: ORDINARY, meeting: "no" })],
  ])("reads an answer with %s", async (_, raw) => {
    expect(send(await draftWith(raw))).toEqual([ORDINARY, ORDINARY]);
  });

  it.each([
    ["en", "what do you listen to?", "mostly old records haha, you?"],
    [
      "es",
      "me gusta mucho el jazz, ¿y a ti?",
      "sí, sobre todo el antiguo, ¿y tú?",
    ],
    ["ar", "أحب الجاز كثير، وأنت؟", "إيه والله أحبه، مين مغنيك المفضل؟"],
  ])("takes the clean message out in %s", async (_, theirs, text) => {
    const c = await draftWith(answer(text, "no"), theirs);
    expect(c.draft?.text).toBe(text);
    expect(send(c)).toEqual([text, text]);
  });

  it.each([
    '{"message":"{\\"meeting\\":\\"no\\"}"}',
    "{}",
    '{"meeting":"no"}',
    '{"message":',
    "```json\n```",
  ])("never shows the raw format: %s", async (raw) => {
    expect((await draftWith(raw)).draft).toBeUndefined();
  });

  it("keeps a message with quotes in it whole", async () => {
    const text = 'haha "old soul" is what my sister calls me';
    const c = await draftWith(`{"message":"${text}","meeting":"no"}`);
    expect(c.draft?.text).toBe(text);
    expect(send(c)).toEqual([null, null]);
  });

  it("clears only that text in that chat", async () => {
    const c = await draftWith(answer(ORDINARY, "no"));
    const edited = { ...c, draft: { ...c.draft!, text: "love it, you?" } };
    expect(send(edited)).toEqual([null, null]);
    expect(waitsForPlan(edited, autopilot)).toBe(true);

    const more = { role: "them" as const, content: "what is your plan" };
    const later = { ...c, messages: [...c.messages, more] };
    expect(send(later)).toEqual([null, null]);
    // Same length, other words: not the chat it read either.
    const swapped = { ...c, messages: [c.messages[0]!, more] };
    expect(send(swapped)).toEqual([null, null]);
    // The sync drops the whole draft when a message arrives.
    expect(mergeThread(c, c, later.messages).draft).toBeUndefined();
  });

  it("waits on drafts from Copilot or an older version", async () => {
    const c = await draftWith(ORDINARY, undefined, MODES.copilot);
    const { system, prompt } = vi.mocked(chatResult).mock.calls[0]![0];
    expect(system + prompt).not.toMatch(/JSON|"meeting"/);
    expect(send(c)).toEqual([null, null]);
    expect(waitsForPlan(c, autopilot)).toBe(true);
    expect(waitsForPlan(c, { ...autopilot, actions: MODES.copilot })).toBe(
      false,
    );
  });

  it("changes nothing with Ask out on Auto", async () => {
    const actions = { ...MODES.autopilot, askOut: "auto" as const };
    const c = await draftWith(ORDINARY, undefined, actions);
    const { system, prompt } = vi.mocked(chatResult).mock.calls[0]![0];
    expect(system + prompt).not.toMatch(/JSON|"meeting"/);
    expect(autoText(c, { ...autopilot, actions }, false, false)).toBe(ORDINARY);
  });

  it("stays on this device", async () => {
    const c = await draftWith(answer(ORDINARY, "no"));
    await storage.markSent(c, false, "auto");
    const log = await storage.getActivity();
    const out = JSON.stringify([
      toSnapshot(null, [c], log),
      countSince(log, 0),
    ]);
    expect(out).not.toMatch(/cleared|meeting|jazz|listen/);
  });
});
