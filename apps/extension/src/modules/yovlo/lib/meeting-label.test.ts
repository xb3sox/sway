import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import {
  autoDraftTick,
  autoText,
  nextAutoChat,
  safeToAutoSend,
  waitsForPlan,
} from "./auto-draft";
import { checkDone } from "./checked.fake";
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
  await checkDone();
  await storage.updateConversations(() => [chat(theirs)]);
  await autoDraftTick();
  const [c] = await storage.getConversations();
  return c!;
};
const answer = (message: string, meeting: unknown) =>
  JSON.stringify({ message, meeting });
const ORDINARY = "love it, who do you listen to most?";

const drafts = async () =>
  (await storage.getConversations()).map((c) => c.draft?.text);

describe("the model's own word on meeting", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    await storage.setAutoRegion(true);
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
    ["extra words", `Sure, here it is: ${answer(ORDINARY, "no")} Enjoy!`],
    ["a real false", answer(ORDINARY, false)],
    ["the wrong key", JSON.stringify({ reply: ORDINARY, meeting: "no" })],
    ["a full stop", answer(ORDINARY, "no.")],
    [
      "a second label",
      JSON.stringify({ message: ORDINARY, meeting: "no", Meeting: "yes" }),
    ],
    [
      "a third key",
      JSON.stringify({
        message: ORDINARY,
        meeting: "no",
        proposes_meeting: true,
      }),
    ],
    ["a note after it", `${answer(ORDINARY, "no")}\nNote: they want a call`],
    ["a cut second line", answer(`${ORDINARY}\njk, my place or yours?`, "no")],
    ["a cut name", answer(`me: ${ORDINARY}`, "no")],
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
    ["a bare fence", `\`\`\`\n${answer(ORDINARY, "no")}\n\`\`\``],
    ["No in capitals", answer(ORDINARY, " NO ")],
    ["the keys turned round", `{"meeting": "no", "message": "${ORDINARY}"}`],
    ["space around the message", answer(`  ${ORDINARY} `, "no")],
    ["quotes around the message", answer(`"${ORDINARY}"`, "no")],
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

  it.each([
    "the message text",
    "The message text, written out in full and ready to send",
    "love it! meeting: no",
    'love it!", "meeting": "no',
    "meeting: no",
    "message: love it!",
    "¡me encanta! reunión: no",
    "حلو! اجتماع: لا",
  ])("never drafts or sends the answer format: %s", async (text) => {
    expect((await draftWith(answer(text, "no"))).draft).toBeUndefined();
    expect(safeToAutoSend(text)).toBe(false);
  });

  it.each(["how was the meeting?", "no message from my boss today, finally"])(
    "keeps ordinary words: %s",
    (text) => {
      expect(safeToAutoSend(text)).toBe(true);
    },
  );

  it("one odd answer doesn't stop the other chats, nor is asked for again", async () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    const ids = ["m1", "m2", "m3"];
    vi.mocked(chatResult).mockImplementation(async ({ prompt }) => ({
      text: prompt.includes("odd one")
        ? '{"response":"hi","meeting":"no"}'
        : answer(ORDINARY, "no"),
    }));
    await storage.setSettings({ actions: MODES.autopilot });
    await checkDone();
    await storage.updateConversations(() =>
      ids.map((matchId, i) => ({
        ...chat(i ? "I like jazz, you?" : "odd one"),
        matchId,
      })),
    );
    await autoDraftTick();
    expect(await drafts()).toEqual([undefined, ORDINARY, ORDINARY]);
    const calls = vi.mocked(chatResult).mock.calls.length;
    await autoDraftTick();
    await autoDraftTick();
    expect(chatResult).toHaveBeenCalledTimes(calls);
    const list = await storage.getConversations();
    expect(JSON.stringify(toSnapshot(null, list, []))).not.toMatch(
      /noDraft|odd one/,
    );

    // Something new in the chat, or an hour later: worth another try.
    vi.setSystemTime(Date.now() + 61 * 60_000);
    // The background asked for the country's answer again meanwhile.
    await storage.setAutoRegion(true);
    await autoDraftTick();
    expect(vi.mocked(chatResult).mock.calls.length).toBe(calls + 1);
    await storage.updateConversation("m1", (c) => ({
      ...c,
      messages: [...c.messages, { role: "them", content: "so, jazz?" }],
    }));
    await autoDraftTick();
    expect(vi.mocked(chatResult).mock.calls.length).toBe(calls + 2);
    vi.useRealTimers();
  });

  it.each([{ text: "", error: "rate" as const }, { text: "" }])(
    "stops the pass when the AI itself gives nothing: %o",
    async (result) => {
      vi.mocked(chatResult).mockResolvedValue(result);
      await storage.setSettings({ actions: MODES.autopilot });
      await checkDone();
      await storage.updateConversations(() => [
        chat(),
        { ...chat(), matchId: "m2" },
      ]);
      await autoDraftTick();
      expect(chatResult).toHaveBeenCalledTimes(1);
      await autoDraftTick(); // back later: nothing was given up on
      expect(chatResult).toHaveBeenCalledTimes(2);
    },
  );

  it("says why for the panel's three options too", async () => {
    const c = { ...chat(), draft: { text: ORDINARY, at: 0, options: ["a"] } };
    expect(send(c)).toEqual([null, null]);
    expect(waitsForPlan(c, autopilot)).toBe(true);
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
