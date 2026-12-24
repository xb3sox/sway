import { describe, expect, it } from "vitest";
import { storage as wxtStorage } from "wxt/utils/storage";

import { humanize, isSlop, photoNoteOf, withoutSlop } from "./ai";
import { detectFlags, triageConversation, withTriage } from "./analyze";
import {
  actionFor,
  autoText,
  autoTriedBefore,
  withoutTried,
  needsInsight,
  nextAutoChat,
  sendStatus,
  sentRecently,
  waitsForPlan,
  withTried,
} from "./auto-draft";
import { decideSwipe, sameCard, swipeAllowed, swipedToday } from "./engine";
import { chatsOf, datesOf, insightsOf, matchesOf, whenOf } from "./journey";
import {
  dateReadiness,
  dateReady,
  learnOpeners,
  learnStyle,
  looksConfirmed,
  nextMoves,
} from "./learn";
import { clearedKey } from "./meetup";
import {
  MODES,
  countSince,
  hasAuto,
  modeOf,
  serial,
  settle,
  storage,
  toSnapshot,
  withoutAuto,
} from "./storage";
import {
  isOutOfLikes,
  parseProfileText,
  showsCardControls,
  superLikesIn,
  tinderMatchId,
  withoutHubHeader,
} from "./tinder";
import { mergeList, mergeMessages, mergeThread } from "./tinder-sync";

import type { Conversation, Message, Settings } from "./storage";

const me = (content: string, sentAt?: string): Message => ({
  role: "me",
  content,
  sentAt,
});
const them = (content: string, sentAt?: string): Message => ({
  role: "them",
  content,
  sentAt,
});
const NOW = Date.parse("2026-11-22T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
/** The model cleared the draft of meeting, so only the other rules decide. */
const labeled = (c: Conversation): Conversation =>
  c.draft
    ? { ...c, draft: { ...c.draft, cleared: clearedKey(c, c.draft.text) } }
    : c;

const convo = (
  messages: Message[],
  extra: Partial<Conversation> = {},
): Conversation =>
  withTriage(
    labeled({
      matchId: extra.matchId ?? "m",
      name: "Sam",
      updatedAt: 0,
      messages,
      ...extra,
    }),
    NOW,
  );

/** What autopilot would type in the open chat, and in its chat round. */
const sends = (
  c: Conversation,
  settings: Pick<Settings, "actions" | "autoTo">,
) => [
  autoText(c, settings, false, false),
  nextAutoChat([c], settings, [])?.draft?.text ?? null,
];

const ids = (cs: Conversation[]) =>
  nextMoves(cs).map((m) => `${m.kind}:${m.conversation.matchId}`);

const at = (h: number) => new Date(2026, 10, 22, h).getTime();

const asker = (...replies: string[]) => {
  let n = 0;
  const ask = async () => replies[n++] ?? "";
  return { ask, calls: () => n };
};

describe("detectFlags", () => {
  it.each([
    ["call me 0501234567", "phone"],
    ["+971 50 123 4567", "phone"],
    ["رقمي ٠٥٠١٢٣٤٥٦٧", "phone"],
    ["add me on snap @lily22", "snapchat"],
    ["let's talk on telegram @x", "telegram"],
    ["text me on whatsapp", "whatsapp"],
    ["I do bitcoin trading signals", "crypto"],
    ["can you send me money for the ticket", "money"],
    ["buy me a gift card", "money"],
    ["ممكن تحويل بسيط", "money"],
    ["why won't you answer me", "pressure"],
    ["check https://bit.ly/abc", "link"],
    // Real tinder list previews (preview + its screen-reader suffix).
    ["056.834.6598  Jojo’s last message was: 056.8", "phone"],
    ["+66 61 931 9495 My WhatsApp Nipaporn’s last message", "phone"],
    ["Hi dating available 0562173057 Fay’s last message", "phone"],
  ])("flags %s", (text, code) => {
    expect(detectFlags(text)).toContain(code);
  });

  it.each([
    "free on 2026-07-15?",
    "I'm 28 and 175cm",
    "running v1.2.3.4",
    "I love snapping photos",
    "I'm at work right now",
    "hey how was your week",
    "You sent a GIF Your last message was: You sent a GIF",
    "ع ذوقك Your last message was: ع ذوقك",
  ])("does not flag %s", (text) => {
    expect(detectFlags(text)).toEqual([]);
  });
});

describe("triage", () => {
  const triage = (messages: Message[]) =>
    triageConversation({ name: "Sam", messages }, [], NOW).category;

  it("new match needs an opener", () => expect(triage([])).toBe("needs_reply"));
  it("their turn needs a reply", () =>
    expect(triage([me("hi"), them("hey!")])).toBe("needs_reply"));
  it("fresh wait is awaiting", () =>
    expect(triage([them("a"), them("b"), me("c", daysAgo(1))])).toBe(
      "awaiting",
    ));
  it("engaged + quiet 4 days is stale", () =>
    expect(triage([them("a"), them("b"), me("c", daysAgo(4))])).toBe("stale"));
  it("never engaged + quiet 11 days is dead", () =>
    expect(triage([me("hi"), me("hello?", daysAgo(11))])).toBe("dead"));
  it("unknown age counts as fresh", () =>
    expect(triage([them("a"), them("b"), me("c")])).toBe("awaiting"));
  it("keeps an earlier scam flag (sticky until 'safe')", () =>
    expect(convo([them("0501234567"), them("ok see you")]).flags).toEqual([
      "phone",
    ]));
  it("the user's 'safe' decision clears flags", () => {
    expect(convo([them("send money pls")]).triage?.category).toBe("flagged");
    expect(
      convo([them("send money pls")], { safe: true }).triage?.category,
    ).toBe("needs_reply");
  });
});

describe("mergeMessages", () => {
  it("appends the new tail by overlap and keeps repeats", () => {
    expect(
      mergeMessages(
        [me("lol"), them("haha")],
        [them("haha"), me("x"), them("haha")],
      ).map((m) => m.content),
    ).toEqual(["lol", "haha", "x", "haha"]);
  });
  it("no change when the window is already stored", () => {
    const stored = [me("a"), them("b"), me("c")];
    expect(mergeMessages(stored, [them("b")])).toBe(stored);
  });
  it("takes a superset window (scrolled up)", () =>
    expect(mergeMessages([them("b")], [me("a"), them("b")]).length).toBe(2));
  it("prepends older messages when the window ends inside the stored head", () =>
    expect(
      mergeMessages([them("b"), me("c")], [me("a"), them("b")]).map(
        (m) => m.content,
      ),
    ).toEqual(["a", "b", "c"]));
});

describe("mergeThread", () => {
  const base = {
    matchId: "1",
    name: "Sam",
    updatedAt: 1,
    messages: [them("hi")],
    draft: { text: "hey", at: 1 },
    followedUp: true,
  };
  it("drops the draft and resets follow-up when they write", () => {
    const merged = mergeThread(
      base,
      base,
      [them("hi"), them("you there?")],
      NOW,
    );
    expect(merged.draft).toBeUndefined();
    expect(merged.followedUp).toBeUndefined();
  });
  it("keeps the draft when nothing changed", () =>
    expect(mergeThread(base, base, [them("hi")], NOW).draft?.text).toBe("hey"));
});

describe("decideSwipe", () => {
  it("passes on a boundary, even a short one", () =>
    expect(decideSwipe("Loves to smoke weed", ["weed"], null).direction).toBe(
      "pass",
    ));
  it("passes on a scam bio", () =>
    expect(decideSwipe("add me on telegram @cash", [], null).direction).toBe(
      "pass",
    ));
  it("likes and labels shared interests", () =>
    expect(
      decideSwipe("Weekend Travel addict", [], { interests: ["Travel"] }).label,
    ).toContain("Travel"));
  it("likes by default", () =>
    expect(decideSwipe("hello", [], null).direction).toBe("like"));
});

describe("swipeAllowed", () => {
  const actions = {
    swipe: "auto",
    chat: "off",
    followUp: "off",
    askOut: "off",
  } as const;

  it("swipes only on Auto, unpaused, in a visible tab", () => {
    expect(swipeAllowed({ actions }, false, false)).toBe(true);
    expect(swipeAllowed({ actions }, true, false)).toBe(false);
    expect(swipeAllowed({ actions }, false, true)).toBe(false);
    expect(
      swipeAllowed({ actions: { ...actions, swipe: "off" } }, false, false),
    ).toBe(false);
  });
});

describe("sameCard", () => {
  it("tells the judged card from the next one", () => {
    expect(sameCard({ name: "Sara", age: 26 }, { name: "Sara", age: 26 })).toBe(
      true,
    );
    expect(sameCard({ name: "Sara", age: 26 }, { name: "Lina", age: 26 })).toBe(
      false,
    );
    expect(sameCard({ name: "Sara", age: 26 }, {})).toBe(false);
  });
});

describe("tinder labels in other languages", () => {
  it("sees card controls in English, Spanish and Arabic", () => {
    expect(showsCardControls("Lina 26\nOPEN PROFILE")).toBe(true);
    expect(showsCardControls("Lina 26\nAbrir perfil")).toBe(true);
    expect(showsCardControls("لينا ٢٦\nسوبر لايك")).toBe(true);
    expect(showsCardControls("No one new around you")).toBe(false);
  });

  it("reads the Super Like count, never guesses", () => {
    expect(superLikesIn("Nope\nSuper Like\n3\nLike")).toBe(3);
    expect(superLikesIn("سوبر لايك\n٢")).toBe(2);
    expect(superLikesIn("Super Like\nGet more")).toBeNull();
    expect(superLikesIn("Super Likes are great\n3")).toBeNull();
  });

  it("drops the Explore hub header in any language", () => {
    expect(withoutHubHeader("Volver a Explorar\nHub\nLina 26")).toBe("Lina 26");
    expect(withoutHubHeader("Lina 26\nBio")).toBe("Lina 26\nBio");
  });

  it("spots the out-of-likes upsell", () => {
    expect(isOutOfLikes("You're out of likes!")).toBe(true);
    expect(isOutOfLikes("Likes ilimitados con Tinder Plus")).toBe(true);
    expect(isOutOfLikes("It's a match!")).toBe(false);
  });
});

describe("tinder adapter", () => {
  it("keeps the full 48-char match id (two user ids)", () => {
    const id = "614d3af97781dd0100876a90697fd15741aac4855a9ce68f";
    expect(tinderMatchId(`https://tinder.com/app/messages/${id}`)).toBe(id);
  });

  it("parses the own-profile page text", () => {
    const text = [
      "Sam32",
      "Looking for",
      "😍",
      "Long-term, open to short",
      "About me",
      "Coffee, books and long walks.",
      "Essentials",
      "177 cm",
      "Interests",
      "Travel",
      "Reading",
      "Foodie",
      "My anthem",
      "luther",
      "View all 20",
      "Edit Info",
      "(90% complete)",
    ].join("\n");
    expect(parseProfileText(text)).toEqual({
      name: "Sam",
      lookingFor: "Long-term, open to short",
      bio: "Coffee, books and long walks.",
      interests: ["Travel", "Reading", "Foodie"],
    });
  });

  it("parses an Arabic profile page", () => {
    const text = [
      "سارة ٢٨",
      "أبحث عن",
      "شريك طويل الأمد",
      "نبذة عني",
      "قهوة وكتب",
      "الاهتمامات",
      "سفر",
      "قراءة",
    ].join("\n");
    expect(parseProfileText(text)).toEqual({
      name: "سارة",
      lookingFor: "شريك طويل الأمد",
      bio: "قهوة وكتب",
      interests: ["سفر", "قراءة"],
    });
  });
});

describe("memory", () => {
  const threads = [
    convo([me("Pizza or sushi? 🍕"), them("sushi!")], { matchId: "a" }),
    convo([me("Hey"), me("hello?")], { matchId: "b" }),
    convo(
      [
        me("Best trip you've taken lately?"),
        them("Bali"),
        me("Nice, solo or with friends?"),
        me("I'm planning one too"),
      ],
      { matchId: "c" },
    ),
  ];

  it("learns which openers got replies", () => {
    expect(learnOpeners(threads)).toEqual({
      sent: 3,
      replied: 2,
      winners: ["Pizza or sushi? 🍕", "Best trip you've taken lately?"],
    });
  });

  it("learns the user's style from sent messages", () => {
    const style = learnStyle(threads)!;
    expect(style.sample).toBe(6);
    expect(style.emojiShare).toBeCloseTo(1 / 6);
    expect(style.arabicShare).toBe(0);
  });
});

describe("dates + next move", () => {
  const warm = [
    me("a"),
    them("b"),
    me("c"),
    them("d"),
    me("e"),
    them("f"),
    me("g"),
    them("so what do you do for fun?"),
  ];

  it("a warm thread is ready for a date", () =>
    expect(dateReady(convo(warm))).toBe(true));
  it("a short thread is not", () =>
    expect(dateReady(convo(warm.slice(-3)))).toBe(false));

  const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();
  const readiness = (messages: Message[]) =>
    dateReadiness(convo(messages), NOW);

  it("waits when the user sent last", () =>
    expect(readiness([...warm, me("so?")])).toBe("waiting"));
  it("is slow when her reply is days old", () =>
    expect(
      readiness([...warm.slice(0, -1), them("hey sorry", daysAgo(4))]),
    ).toBe("slow"));
  it("is slow when she answered days after the user's messages", () =>
    expect(
      readiness([
        ...warm.slice(0, -2),
        me("you there?", daysAgo(5)),
        them("haha yes what's up?", hoursAgo(1)),
      ]),
    ).toBe("slow"));
  it("is one-sided when the user sent 3 in a row", () =>
    expect(
      readiness([
        ...warm.slice(0, -1),
        me("x"),
        me("y"),
        them("hm ok, and you?"),
      ]),
    ).toBe("oneSided"));
  it("is low energy on one-word replies", () =>
    expect(
      readiness([
        ...warm.slice(0, -2),
        me("q"),
        them("ok"),
        me("r"),
        them("lol"),
      ]),
    ).toBe("lowEnergy"));
  it("is ready on a fresh, engaged reply", () =>
    expect(
      readiness([
        ...warm.slice(0, -2),
        me("what do you do for fun?", hoursAgo(3)),
        them("hiking mostly, you?", hoursAgo(2)),
      ]),
    ).toBe("ready"));
  it("a planned date is never ready again", () =>
    expect(
      dateReadiness(convo(warm, { date: { stage: "proposed", at: 0 } }), NOW),
    ).toBe("planned"));

  it("takes notes from their first reply, then as the chat grows", () => {
    const insight = {
      summary: "s",
      interests: [],
      vibe: "",
      dateIdeas: [],
      redFlags: [],
      at: 0,
    };
    expect(needsInsight(convo([me("hi")]))).toBe(false);
    expect(needsInsight(convo([me("hi"), them("hey")]))).toBe(true);
    expect(
      needsInsight(convo(warm, { insight: { ...insight, messages: 6 } })),
    ).toBe(false);
    expect(
      needsInsight(convo(warm, { insight: { ...insight, messages: 2 } })),
    ).toBe(true);
  });
  it("reads a yes after a proposal", () =>
    expect(
      looksConfirmed(
        convo([...warm, me("coffee thursday?"), them("yes sounds good")], {
          date: { stage: "proposed", at: 0 },
        }),
      ),
    ).toBe(true));

  it("ranks the most valuable moves, one per chat, never scams", () => {
    const quiet = convo([them("a"), them("b"), me("c", daysAgo(5))], {
      matchId: "q",
    });
    const reply = convo([me("hi"), them("hey")], { matchId: "r" });
    const date = convo(warm, { matchId: "d" });
    const scam = convo([them("send money")], { matchId: "s" });

    expect(ids([quiet, reply, scam])).toEqual(["reply:r", "revive:q"]);
    expect(ids([quiet, reply, date])).toEqual([
      "date:d",
      "reply:r",
      "revive:q",
    ]);
    expect(nextMoves([quiet, reply, date], 1)).toHaveLength(1);
    expect(ids([scam])).toEqual([]);
  });
});

describe("providers", () => {
  it("allows https anywhere, plain http only on this computer", async () => {
    const { isSafeAiUrl } = await import("./providers");
    expect(isSafeAiUrl("https://api.example.com/v1")).toBe(true);
    expect(isSafeAiUrl("http://localhost:11434")).toBe(true);
    expect(isSafeAiUrl("http://127.0.0.1:1234/v1")).toBe(true);
    expect(isSafeAiUrl("http://my-server.lan/v1")).toBe(false);
    expect(isSafeAiUrl("http://localhost.evil.com/v1")).toBe(false);
    expect(isSafeAiUrl("ftp://x")).toBe(false);
    expect(isSafeAiUrl("not a url")).toBe(false);
  });

  it("picks the newest model of the best family, never embeddings", async () => {
    const { pickModel } = await import("./providers");
    expect(
      pickModel("gemini", [
        "text-embedding-004",
        "gemini-2.5-flash",
        "gemini-3.8-flash",
        "gemini-3.8-flash-image",
        "gemini-3.8-pro",
      ]),
    ).toBe("gemini-3.8-flash");
    expect(
      pickModel("openai", [
        "gpt-4o-mini",
        "gpt-5.1-mini",
        "gpt-5-mini",
        "gpt-image-1",
      ]),
    ).toBe("gpt-5.1-mini");
    expect(
      pickModel("openrouter", [
        "openai/gpt-5",
        "meta-llama/llama-3.3-70b-instruct:free",
      ]),
    ).toBe("meta-llama/llama-3.3-70b-instruct:free");
    expect(pickModel("groq", ["whisper-large-v3"])).toBe("");
  });

  it("reads model lists in every shape", async () => {
    const { modelIds } = await import("./providers");
    expect(modelIds({ data: [{ id: "models/gemini-3.8-flash" }] })).toEqual([
      "gemini-3.8-flash",
    ]);
    expect(modelIds([{ id: "openai/gpt-5" }])).toEqual(["openai/gpt-5"]);
    expect(modelIds({ models: [{ name: "qwen3:4b" }] })).toEqual(["qwen3:4b"]);
  });

  it("names why a provider failed", async () => {
    const { statusCode } = await import("./providers");
    expect(statusCode(401)).toBe("key");
    expect(statusCode(403, true)).toBe("origin");
    expect(statusCode(429)).toBe("rate");
    expect(statusCode(404)).toBe("model");
    // The user's own key ran dry: nothing to do with a YOVLO plan.
    expect(statusCode(402)).toBe("credit");
  });

  it("moves the old single API key into its provider's slot", async () => {
    const { migrateLegacyKey } = await import("./providers");
    expect(
      migrateLegacyKey(
        {
          openaiKey: "k",
          openaiBaseUrl: "https://api.groq.com/openai/v1/",
          openaiModel: "m",
          aiProvider: "openai",
        },
        {},
      ),
    ).toEqual({
      providers: { groq: { key: "k", model: "m" } },
      aiProvider: "groq",
    });
    expect(
      migrateLegacyKey(
        { openaiKey: "k", openaiBaseUrl: "https://my.host/v1" },
        {},
      )?.providers.custom,
    ).toEqual({ key: "k", model: "", baseUrl: "https://my.host/v1" });
    expect(migrateLegacyKey({}, {})).toBeNull();
  });

  it("auto tries only set-up providers, in the user's order", async () => {
    const { chainOf } = await import("./llm");
    const { DEFAULT_SETTINGS, normalizeAi } = await import("./storage");
    const settings = normalizeAi({
      ...DEFAULT_SETTINGS,
      providers: {
        groq: { key: "k", model: "" },
        gemini: { key: "", model: "" },
      },
    });
    expect(chainOf(settings, false)).toEqual(["groq", "ollama", "builtin"]);
    expect(chainOf(settings, true).at(-1)).toBe("cloud");
    expect(chainOf({ ...settings, aiProvider: "gemini" }, false)).toEqual([
      "gemini",
    ]);
  });

  it("uses YOVLO Cloud only when eligible and switched on", async () => {
    const { chainOf, cloudAllowed } = await import("./llm");
    const { DEFAULT_SETTINGS, normalizeAi } = await import("./storage");
    const settings = normalizeAi(DEFAULT_SETTINGS);
    const pinned = { ...settings, aiProvider: "cloud" as const };

    // Eligible, switch off (the default): no Cloud, even when pinned
    // (a Cloud pin then falls back to the rest of the Auto chain).
    expect(chainOf(settings, cloudAllowed(true, null))).not.toContain("cloud");
    expect(chainOf(pinned, cloudAllowed(true, null))).toEqual([
      "ollama",
      "builtin",
    ]);
    // Eligible and switched on.
    expect(chainOf(settings, cloudAllowed(true, "u1"))).toContain("cloud");
    expect(chainOf(pinned, cloudAllowed(true, "u1"))).toEqual(["cloud"]);
    // Switched on but the plan no longer includes it.
    expect(chainOf(settings, cloudAllowed(false, "u1"))).not.toContain("cloud");
  });
});

describe("journey", () => {
  it("keeps the activity log newest first and capped", async () => {
    const { appendActivity } = await import("./storage");
    let log: Parameters<typeof appendActivity>[0] = [];
    for (let i = 0; i < 305; i++)
      log = appendActivity(log, { kind: "like", name: String(i), at: i });
    expect(log).toHaveLength(300);
    expect(log[0]!.name).toBe("304");
  });

  it("counts today's swipes for the daily cap", () => {
    expect(
      swipedToday(
        [
          { kind: "like", name: "", at: at(9) },
          { kind: "pass", name: "", at: at(8) },
          { kind: "sent", name: "", at: at(8) },
          { kind: "like", name: "", at: at(-2) },
        ],
        at(12),
      ),
    ).toBe(2);
  });

  it("modes are presets of actions; anything else is custom", () => {
    expect(modeOf(MODES.autopilot)).toBe("autopilot");
    expect(modeOf({ ...MODES.copilot, askOut: "off" })).toBe("custom");
  });

  it("picks the action that covers the next message", () => {
    expect(actionFor(convo([me("hi"), them("hey")]))).toBe("chat");
    expect(actionFor(convo([them("a"), them("b"), me("c", daysAgo(5))]))).toBe(
      "followUp",
    );
    expect(actionFor(convo([them("a"), me("c", daysAgo(1))]))).toBeNull();
  });

  it("splits matches, chats and dates", () => {
    const fresh = convo([], { matchId: "n" });
    const talk = convo([them("hey")], { matchId: "t" });
    const soon = convo([them("x")], {
      matchId: "s",
      date: { stage: "confirmed", at: 0, when: daysAgo(-2) },
    });
    const gone = convo([them("x")], {
      matchId: "g",
      date: { stage: "confirmed", at: 0, when: daysAgo(3) },
    });
    expect(matchesOf([fresh, talk]).map((c) => c.matchId)).toEqual(["n"]);
    expect(chatsOf([fresh, talk]).map((c) => c.matchId)).toEqual(["t"]);
    const dates = datesOf([soon, gone, talk], NOW);
    expect(dates.upcoming.map((c) => c.matchId)).toEqual(["s"]);
    expect(dates.past.map((c) => c.matchId)).toEqual(["g"]);
  });

  it("a date without a readable day is upcoming, last, never past", () => {
    const later = convo([them("x")], {
      matchId: "l",
      date: { stage: "proposed", at: 0, when: daysAgo(-5) },
    });
    const text = convo([them("x")], {
      matchId: "x",
      date: { stage: "proposed", at: 0, when: "Sat 7 pm" },
    });
    const none = convo([them("x")], {
      matchId: "o",
      date: { stage: "proposed", at: 1 },
    });
    const soon = convo([them("x")], {
      matchId: "s",
      date: { stage: "confirmed", at: 0, when: daysAgo(-2) },
    });

    const dates = datesOf([text, later, none, soon], NOW);

    expect(dates.upcoming.map((c) => c.matchId)).toEqual(["s", "l", "x", "o"]);
    expect(dates.past).toEqual([]);
    expect(whenOf("Sat 7 pm")).toBeNull();
    expect(whenOf(undefined)).toBeNull();
    expect(whenOf(daysAgo(0))).toBe(NOW);
  });

  it("insights are real counts from the last 7 days", () => {
    const i = insightsOf(
      [
        { kind: "like", name: "", at: NOW - 1000 },
        { kind: "pass", name: "", at: NOW - 2000 },
        { kind: "invite", name: "", at: NOW - 3000 },
        { kind: "like", name: "", at: NOW - 9 * 86_400_000 },
      ],
      [convo([me("hi"), them("yo")])],
      NOW,
    );
    expect([i.swiped, i.liked, i.sent, i.replyRate]).toEqual([2, 1, 1, 1]);
    expect(i.perDay.at(-1)).toBe(3);
  });
});

describe("list sync", () => {
  it("adds new matches and unopened chats as stubs, never touches synced threads", () => {
    const synced = convo([me("hi"), them("hey")], { matchId: "a" });
    const next = mergeList(
      [synced],
      [
        { matchId: "a", name: "Sam", preview: { role: "them", content: "x" } },
        { matchId: "b", name: "Nora" },
        {
          matchId: "c",
          name: "Stacy",
          preview: { role: "them", content: "Whatsapp 0593866854" },
        },
      ],
      NOW,
    );
    const byId = new Map(next.map((c) => [c.matchId, c]));
    expect(byId.get("a")).toBe(synced);
    expect(matchesOf(next).map((c) => c.matchId)).toEqual(["b"]);
    expect(byId.get("c")!.triage?.category).toBe("flagged");
    expect(mergeList(next, [{ matchId: "b", name: "Nora" }], NOW)).toBe(next);
  });
});

describe("thread sync vs list preview", () => {
  it("keeps the list preview when the opened thread has no text (GIFs only)", () => {
    const stub = convo([], {
      matchId: "g",
      preview: { role: "me", content: "You sent a GIF" },
    });
    const synced = mergeThread(stub, { matchId: "g", name: "Sam" }, [], NOW);
    expect(synced.preview?.content).toBe("You sent a GIF");
    expect(
      mergeList(
        [synced],
        [{ matchId: "g", name: "Sam", preview: synced.preview }],
        NOW,
      ),
    ).toEqual([synced]);
    expect(
      mergeThread(stub, { matchId: "g", name: "Sam" }, [them("hi")], NOW)
        .preview,
    ).toBeUndefined();
  });
});

describe("draft safety guard", () => {
  it("flags off-app drafts so draftFor drops them", () => {
    expect(
      detectFlags("I could start a text conversation on WhatsApp right now"),
    ).not.toEqual([]);
    expect(
      detectFlags("Hey Stacy! I'd rather keep chatting here on Tinder 🙂"),
    ).toEqual([]);
  });
});

describe("humanize", () => {
  it("removes AI tells", () => {
    expect(humanize("Hey — how’s your week going?? 😊😊✨")).toBe(
      "Hey, how's your week going?? 😊",
    );
    expect(humanize("That sounds fun!! – coffee Sat?")).toBe(
      "That sounds fun!, coffee Sat?",
    );
    expect(humanize("haha same 🙂")).toBe("haha same 🙂");
  });
});

describe("list photo sync", () => {
  it("adds the photo to stubs and opened threads, and is idempotent", () => {
    const opened = convo([them("hi")], { matchId: "p" });
    const entries = [{ matchId: "p", name: "Sam", photo: "https://x/1.jpg" }];
    const next = mergeList([opened], entries, NOW);
    expect(next[0]?.photo).toBe("https://x/1.jpg");
    expect(next[0]?.messages).toEqual(opened.messages);
    expect(mergeList(next, entries, NOW)).toBe(next);
  });
});

describe("send safety net", () => {
  it("blocks a second send to the same chat within 10 minutes", () => {
    const log = [
      { kind: "sent" as const, name: "Stacy", at: NOW - 4 * 60_000 },
    ];
    const stacy = { matchId: "s", name: "Stacy" };
    expect(sentRecently(log, stacy, NOW)).toBe(true);
    expect(sentRecently(log, { matchId: "j", name: "Jany" }, NOW)).toBe(false);
    expect(sentRecently(log, stacy, NOW + 7 * 60_000)).toBe(false);
    expect(
      sentRecently([{ kind: "like", name: "Stacy", at: NOW }], stacy, NOW),
    ).toBe(false);
  });

  it("keeps two matches called Sara apart", async () => {
    const draft = { text: "how was your day?", at: NOW };
    const chat = [me("hi"), them("hey!")];
    const one = convo(chat, { matchId: "sara-1", name: "Sara", draft });
    const two = convo(chat, { matchId: "sara-2", name: "Sara", draft });
    await storage.markSent(one, false, "panel");
    const log = await storage.getActivity();

    expect(sentRecently(log, one)).toBe(true);
    expect(sentRecently(log, two)).toBe(false);
    expect(sendStatus(null, log, one)).toBe("sent");
    expect(sendStatus(null, log, two)).toBeNull();
    const settings = { actions: MODES.autopilot, autoTo: "both" } as const;
    expect(nextAutoChat([one, two], settings, log)?.matchId).toBe("sara-2");

    // Logged before ids were kept: which Sara is unknown, so both wait.
    const old = log.map(({ kind, name, at, via }) => ({ kind, name, at, via }));
    expect(sentRecently(old, one)).toBe(true);
    expect(sentRecently(old, two)).toBe(true);
    await wxtStorage.removeItem("local:activity");
  });
});

describe("autopilot asks before a meeting", () => {
  const actions = {
    swipe: "off",
    chat: "auto",
    followUp: "auto",
    askOut: "ask",
  } as const;
  const asks = { actions, autoTo: "both" } as const;
  const dates = { ...asks, actions: { ...actions, askOut: "auto" } } as const;
  const drafted = (text: string, messages = [me("hi"), them("hey!")]) =>
    convo(messages, { draft: { text, at: NOW } });

  const MEETING = [
    // English
    "drink Friday at 8?",
    "yes, Saturday 5 pm works",
    "yes, Saturday",
    "Saturday at eight then",
    "let's grab a coffee sometime",
    "sure, see you there!",
    "it would be great to meet you in person",
    "I was hiking Saturday, are you free Sunday?",
    "I was hiking Saturday, Sunday at 5?",
    "I was thinking drinks on Friday",
    "I can do Friday",
    "I'll be there at 8",
    "I'm down, what time?",
    "how about dinner this week?",
    "want to come over tonight?",
    "count me in",
    "tomorrow?",
    // Spanish
    "¿una copa el viernes a las 8?",
    "sí, el sábado a las 5 me va bien",
    "sí, el sábado",
    "¿te apetece un café?",
    "¡vale, nos vemos allí!",
    "¿quedamos mañana?",
    "el sábado fui al monte, ¿estás libre el domingo?",
    "me encantaría conocerte en persona",
    "¿qué tal el viernes?",
    "te invito a cenar",
    "me apunto, ¿a qué hora?",
    // Arabic
    "نشرب شي الجمعة الساعة ٨؟",
    "نعم، السبت الساعة ٥ مساءً يناسبني",
    "إيه، السبت",
    "وش رايك نتقابل؟",
    "تمام، أشوفك هناك",
    "فاضية بكرة؟",
    "كنت في البر السبت، فاضي الأحد؟",
    "خلينا نطلع نتقهوى",
    "ما رأيك بفنجان قهوة هذا الأسبوع؟",
    "هنتقابل فين؟",
    "موافق، الخميس بعد المغرب",
  ];
  it.each(MEETING)("waits for the user: %s", (text) => {
    expect(sends(drafted(text), asks)).toEqual([null, null]);
    expect(sends(drafted(text), dates)).toEqual([text, text]);
  });

  const ORDINARY = [
    // English
    "I was hiking Saturday",
    "I was hiking Saturday and Sunday, so tired now haha",
    "Saturday, I went hiking with my sister",
    "how was your Friday?",
    "I work every Saturday, what about you?",
    "I'm working Friday, it's going to be a long one",
    "I love lazy Sundays, what do you do on weekends?",
    "happy Friday! how's your week going?",
    "good luck tomorrow!",
    "any plans for the weekend?",
    "nice to meet you! where are you from?",
    "I see you like hiking, which trail is your favorite?",
    "coffee or tea?",
    "yes, I had dinner with my family on Sunday",
    "yeah I love coffee, how do you take yours?",
    "I wake up at 6 every day, are you a morning person?",
    // Spanish
    "el sábado fui de excursión",
    "¿cómo fue tu viernes?",
    "trabajo todos los sábados, ¿y tú?",
    "¡feliz viernes! ¿cómo va tu semana?",
    "suerte mañana!",
    "por la mañana siempre tomo café, ¿y tú?",
    "encantado de conocerte, ¿de dónde eres?",
    "¿café o té?",
    "sí, el domingo estuve con mi familia",
    "me gustaría conocerte mejor, ¿qué música escuchas?",
    // Arabic
    "كنت في البر السبت",
    "كيف كان يوم الجمعة عندك؟",
    "أشتغل كل سبت، وأنت؟",
    "جمعة مباركة! كيف حالك؟",
    "بالتوفيق بكرة!",
    "تشرفت بمعرفتك، من وين أنت؟",
    "قهوة ولا شاي؟",
    "إيه، يوم الأحد رحت البحر مع أهلي",
    "تحبين القهوة؟",
  ];
  it.each(ORDINARY)("still sends: %s", (text) => {
    expect(sends(drafted(text), asks)).toEqual([text, text]);
  });

  it.each([
    ["drink Friday at 8?", "sounds perfect!"],
    ["¿una copa el viernes a las 8?", "¡me encanta la idea!"],
    ["نشرب قهوة الجمعة الساعة ٨؟", "أكيد، فكرة حلوة"],
  ])("waits when the match just suggested it: %s", (theirs, text) => {
    const c = drafted(text, [me("hi"), them(theirs), them("haha")]);
    expect(sends(c, asks)).toEqual([null, null]);
    expect(sends(c, dates)).toEqual([text, text]);
  });

  it("waits on every reply while a meeting is being talked about", () => {
    const talk = [
      them("drink Friday at 8?"),
      me("haha which bar?"),
      them("the small one near the park"),
    ];
    expect(sends(drafted("yes, perfect!", talk), asks)).toEqual([null, null]);
    const chat = drafted("haha that park is lovely", talk);
    expect(sends(chat, asks)).toEqual([null, null]);
    expect(waitsForPlan(chat, asks)).toBe(true);
    const calm = [me("I was hiking Saturday"), them("nice, was it fun?")];
    expect(sends(drafted("yes, so much!", calm), asks)[0]).toBe(
      "yes, so much!",
    );
  });

  it("covers a follow-up in a quiet chat too", () => {
    const quiet = [
      them("hey", daysAgo(9)),
      them("how are you?", daysAgo(9)),
      me("good!", daysAgo(8)),
    ];
    const c = drafted("still up for a drink on Friday?", quiet);
    expect(actionFor(c)).toBe("followUp");
    expect(sends(c, asks)).toEqual([null, null]);
  });

  it("tells the panel why, only when autopilot would send otherwise", () => {
    const c = drafted("drink Friday at 8?");
    const settings = (patch: Partial<typeof MODES.copilot>) => ({
      actions: { ...actions, ...patch },
      autoTo: "both" as const,
    });
    expect(waitsForPlan(c, settings({}))).toBe(true);
    expect(waitsForPlan(c, settings({ askOut: "off" }))).toBe(true);
    expect(waitsForPlan(c, settings({ askOut: "auto" }))).toBe(false);
    expect(waitsForPlan(c, settings({ chat: "ask" }))).toBe(false);
    expect(waitsForPlan({ ...c, excluded: true }, settings({}))).toBe(false);
    expect(waitsForPlan(drafted("how was it?"), settings({}))).toBe(false);
    // Warm chat, date removed: an ordinary draft is not about meeting.
    const warm = Array.from({ length: 5 }, () => [
      me("I love jazz, what about you?"),
      them("same here, it is so good live"),
    ]).flat();
    const jazz = drafted("haha jazz is great, who do you listen to?", warm);
    expect(actionFor(jazz)).toBe("askOut");
    expect(waitsForPlan(jazz, settings({}))).toBe(false);
    // A YOVLO invitation waits for the same reason.
    const invite = { ...c.draft!, kind: "date" as const };
    expect(waitsForPlan({ ...c, draft: invite }, settings({}))).toBe(true);
  });
});

describe("autopilot never retypes", () => {
  it("remembers every attempted text per chat, once", () => {
    const tried = withTried(withTried(undefined, "hey"), "hi");
    expect(autoTriedBefore({ autoTried: tried }, "hey")).toBe(true);
    expect(autoTriedBefore({ autoTried: tried }, "yo")).toBe(false);
    expect(autoTriedBefore({}, "hey")).toBe(false);
    expect(withTried(tried, "hey")).toBe(tried);
    const many = Array.from({ length: 50 }, (_, i) => `m${i}`).reduce<string[]>(
      (l, t) => withTried(l, t),
      [],
    );
    expect(autoTriedBefore({ autoTried: many }, "m0")).toBe(true);
    expect(withoutTried(tried, "hey")).toEqual(["hi"]);
    expect(withoutTried(undefined, "hey")).toBeUndefined();
  });

  it("only offers a draft autopilot may type right now", () => {
    const c = convo([me("hi"), them("hey!")], {
      draft: { text: "how was your day?", at: NOW },
    });
    const actions = {
      swipe: "off",
      chat: "auto",
      followUp: "off",
      askOut: "off",
    } as const;
    const settings = { actions, autoTo: "both" } as const;
    expect(autoText(c, settings, false, false)).toBe("how was your day?");
    expect(autoText(c, settings, true, false)).toBeNull();
    // A background Tinder tab: autopilot waits until it is visible again.
    expect(autoText(c, settings, false, true)).toBeNull();
    expect(
      autoText(
        c,
        { ...settings, actions: { ...actions, chat: "ask" } },
        false,
        false,
      ),
    ).toBeNull();
    expect(
      autoText({ ...c, excluded: true }, settings, false, false),
    ).toBeNull();
  });
});

describe("sticky scam flags", () => {
  it("keeps a flag from an earlier message after a normal reply", () => {
    const c = withTriage(
      convo([them("whatsapp me 0501234567"), them("how are you?")]),
    );
    expect(c.flags).toContain("phone");
    expect(withTriage({ ...c, safe: true }).flags).toBeUndefined();
  });
});

describe("pickVisionModel", () => {
  it("finds an image-capable Ollama model, or none", async () => {
    const { pickVisionModel } = await import("./ai");
    expect(
      pickVisionModel([
        "qwen3-embedding:0.6b",
        "qwen3:4b-instruct",
        "qwen3.5:4b",
      ]),
    ).toBe("qwen3.5:4b");
    expect(pickVisionModel(["qwen2.5vl:3b"])).toBe("qwen2.5vl:3b");
    expect(pickVisionModel(["qwen2.5:3b-instruct"])).toBeUndefined();
  });
});

describe("humanize spaced hyphen", () => {
  it("turns a spaced hyphen dash into a comma, keeps real hyphens", () => {
    expect(humanize("hey Sam - how's it going?")).toBe(
      "hey Sam, how's it going?",
    );
    expect(humanize("a well-known spot")).toBe("a well-known spot");
  });
});

describe("sendStatus", () => {
  const c = { matchId: "m", name: "Sam" };
  it("sending, failed, sent, none", () => {
    expect(
      sendStatus({ matchId: "m", text: "hi", at: NOW - 5_000 }, [], c, NOW),
    ).toBe("sending");
    expect(
      sendStatus({ matchId: "m", text: "hi", at: NOW - 70_000 }, [], c, NOW),
    ).toBe("failed");
    expect(
      sendStatus(
        { matchId: "m", text: "hi", at: NOW, failed: true },
        [],
        c,
        NOW,
      ),
    ).toBe("failed");
    expect(
      sendStatus(
        null,
        [{ kind: "sent", name: "Sam", at: NOW - 30_000, via: "panel" }],
        c,
        NOW,
      ),
    ).toBe("sent");
    expect(
      sendStatus(
        null,
        [{ kind: "sent", name: "Sam", at: NOW - 30_000, via: "auto" }],
        c,
        NOW,
      ),
    ).toBeNull();
  });

  it("tells a submitted but unconfirmed send from one never attempted", () => {
    const expired = { matchId: "m", text: "hi", at: NOW - 70_000 };
    // Typed and submitted, never seen in the thread: it may have landed.
    expect(sendStatus({ ...expired, tried: true }, [], c, NOW)).toBe("unsure");
    expect(
      sendStatus({ ...expired, at: NOW - 660_000, tried: true }, [], c, NOW),
    ).toBe("unsure");
    // Still inside the window: keeps watching the thread.
    expect(
      sendStatus({ ...expired, at: NOW - 5_000, tried: true }, [], c, NOW),
    ).toBe("sending");
    // Never typed (no composer, wrong chat, ...): plainly not sent.
    expect(sendStatus(expired, [], c, NOW)).toBe("failed");
    // Tinder kept the text: not sent, whether or not it was tried.
    expect(
      sendStatus({ ...expired, tried: true, failed: true }, [], c, NOW),
    ).toBe("failed");
    // Another chat's send says nothing about this one.
    expect(
      sendStatus({ ...expired, matchId: "x", tried: true }, [], c, NOW),
    ).toBeNull();
  });
});

describe("serial", () => {
  it("runs read-modify-writes one at a time, even after a failure", async () => {
    let value = 0;
    const bump = () =>
      serial(async () => {
        const read = value;
        await new Promise((r) => setTimeout(r, 5));
        value = read + 1;
      });
    const boom = serial(async () => {
      throw new Error("x");
    });
    await Promise.all([bump(), bump(), boom.catch(() => {}), bump()]);
    expect(value).toBe(3);
  });
});

describe("settle", () => {
  it("re-applies a change the other context wrote over", async () => {
    const key = "local:settleTest";
    await wxtStorage.setItem(key, { a: 0, b: 0 });
    let clobbered = false;
    const read = async () => {
      const value = (await wxtStorage.getItem<Record<string, number>>(key))!;
      // The other context (tinder tab) saves its stale copy over our write.
      if (value.a === 1 && !clobbered) {
        clobbered = true;
        await wxtStorage.setItem(key, { a: 0, b: 1 });
        return { a: 0, b: 1 };
      }
      return value;
    };
    await settle("settleTest", read, (v) => ({ ...v, a: 1 }));
    expect(await wxtStorage.getItem(key)).toEqual({ a: 1, b: 1 });
  });

  it("writes nothing when the change is already in", async () => {
    let reads = 0;
    await settle(
      "settleNoop",
      async () => {
        reads++;
        return { a: 1 };
      },
      (v) => ({ ...v, a: 1 }),
    );
    expect(reads).toBe(1);
  });
});

describe("photoNoteOf", () => {
  it("keeps scenes, drops anything about the person", () => {
    expect(photoNoteOf("Hiking a mountain trail at sunset")).toBe(
      "Hiking a mountain trail at sunset",
    );
    expect(photoNoteOf("Book and doll on floral background")).not.toBe("");
    for (const t of [
      "NONE",
      "A woman posing for a close-up portrait photo indoors.",
      "Selfie taken on a white bed with pillows.",
      "A person with dreadlocks wearing a graphic shirt indoors.",
      "BED",
      "candlelit forest, searching for fuck.",
    ])
      expect(photoNoteOf(t)).toBe("");
  });
});

describe("isSlop", () => {
  it("catches AI-sounding words, not normal texts", () => {
    expect(isSlop("what's the vibe of that number? 😏")).toBe(true);
    expect(isSlop("I'd love to hear more")).toBe(true);
    expect(isSlop("ok that trail looks unreal, where was that?")).toBe(false);
    expect(isSlop("haha connecting flights are the worst")).toBe(false);
  });
  it("rejects generic machine-like Arabic replies without rejecting casual texts", () => {
    expect(isSlop("شكرا لوجودي في الموضوع، ما رأيك في الحديث اليوم؟")).toBe(
      true,
    );
    expect(isSlop("هههه هدي شوي، وش صار؟")).toBe(false);
  });
  it("catches looks, made-up photos and off-app asks (real bad drafts)", () => {
    for (const bad of [
      "hey zarina. just wanted to say hi. you look nice on the match. what are you into?",
      "what's the story behind your smile today? 😏",
      "i saw the photo you posted on the beach and it made me smile",
      "i thought i'd share this quick photo from a lake",
      "i saw you posted a video of the lake and it was beautiful",
      "would you like to join me for a coffee tomorrow? just call me after.",
    ])
      expect({ text: bad, slop: isSlop(bad) }).toEqual({
        text: bad,
        slop: true,
      });
    for (const ok of [
      "Hey Smile 👋 How’s the weekend? 😊",
      "that trail looks unreal, where was that?",
      "what did you eat this week? 🥔",
    ])
      expect({ text: ok, slop: isSlop(ok) }).toEqual({ text: ok, slop: false });
  });
});

describe("withoutSlop", () => {
  it("keeps a clean first draft (one call)", async () => {
    const a = asker("how was the hike?");
    expect(await withoutSlop(a.ask)).toBe("how was the hike?");
    expect(a.calls()).toBe(1);
  });
  it("redrafts once when the first has AI words", async () => {
    const a = asker("love the vibe", "how was the hike?");
    expect(await withoutSlop(a.ask)).toBe("how was the hike?");
    expect(a.calls()).toBe(2);
  });
  it("gives up after two slop drafts", async () => {
    const a = asker("love the vibe", "what a journey", "never asked");
    expect(await withoutSlop(a.ask)).toBe("");
    expect(a.calls()).toBe(2);
  });
});

describe("flag guards", () => {
  it("withoutAuto stops everything that runs on its own", () => {
    const actions = withoutAuto(MODES.autopilot);
    expect(hasAuto(actions)).toBe(false);
    expect(actions).toEqual({
      swipe: "off",
      chat: "ask",
      followUp: "ask",
      askOut: "ask",
    });
  });

  it("withoutAuto keeps choices that are not auto", () => {
    expect(withoutAuto(MODES.copilot)).toEqual(MODES.copilot);
  });
});

describe("countSince", () => {
  it("counts new activity per kind and trigger, without names", () => {
    const rows = countSince(
      [
        { kind: "sent", name: "Sam", at: 30, via: "auto" },
        { kind: "sent", name: "Lee", at: 20, via: "auto" },
        { kind: "like", name: "Ana", at: 15 },
        { kind: "sent", name: "Old", at: 10, via: "panel" },
      ],
      10,
    );
    expect(rows).toEqual([
      { kind: "sent", via: "auto", count: 2 },
      { kind: "like", via: "user", count: 1 },
    ]);
    expect(JSON.stringify(rows)).not.toContain("Sam");
  });
});

describe("toSnapshot", () => {
  it("uploads dates and activity without names or chats", () => {
    const c = convo([me("hi"), them("dinner friday?")], {
      matchId: "m1",
      date: { stage: "confirmed", at: 5, when: "Fri 8pm", place: "Cafe" },
    });
    const snapshot = toSnapshot(
      null,
      [c],
      [{ kind: "date", name: "Sam", at: 5 }],
    );
    // The place stays on the device.
    expect(snapshot.dates).toEqual([
      { stage: "confirmed", at: 5, when: "Fri 8pm" },
    ]);
    expect(snapshot.activity).toEqual([{ kind: "date", at: 5 }]);
    const json = JSON.stringify(snapshot);
    expect(json).not.toContain("Sam");
    expect(json).not.toContain("dinner");
    expect(json).not.toContain("Cafe");
    expect(json).not.toContain("m1");
  });
});
