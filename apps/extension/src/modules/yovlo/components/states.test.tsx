// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { Message, sendMessage } from "~/lib/messaging";

import en from "../../../../../../packages/i18n/src/translations/en/extension.json" with { type: "json" };
import { draftFor } from "../lib/ai";
import { runOutboxOp } from "../lib/outbox";
import { MODES, storage } from "../lib/storage";
import { checkSurvey } from "../lib/survey";
import { unsentPlans, unsentReplies } from "../lib/unsent";
import { AutoHoldBar } from "./panel/auto-hold";
import { FirstImpression } from "./panel/first-impression";
import { ChoiceCard, NavContext } from "./panel/kit";
import { TesterSurvey } from "./panel/survey";
import { ChatScreen } from "./screens/chat";
import { Chats } from "./screens/chats";
import { Dates } from "./screens/dates";
import { Matches } from "./screens/matches";
import { PlanDate } from "./screens/plan-date";
import { Today } from "./screens/today";

import type { OutboxOp } from "../lib/outbox";
import type { Conversation, Outbox } from "../lib/storage";
import type { Nav } from "./panel/kit";
import type { ReactNode } from "react";
import type { Root } from "react-dom/client";

// Peach means "yours, and not final yet" (docs/BRAND.md, "The peach rule").
// Each state is rendered by its real screen; the fill it sits on must be the
// right one, and a word plus an icon must say the same.

/** The real English text, without loading the i18n runtime. */
vi.mock("@workspace/i18n", async (original) => ({
  ...(await original<object>()),
  useTranslation: () => ({
    t: (key: string, values: Record<string, unknown> = {}) => {
      const text = key
        .split(".")
        .reduce<unknown>(
          (at, part) => (at as Record<string, unknown> | undefined)?.[part],
          en,
        );
      return (typeof text === "string" ? text : key).replace(
        /\{\{(\w+)\}\}/g,
        (_, name: string) => String(values[name]),
      );
    },
    i18n: { language: "en" },
  }),
}));

/** The Tinder tab and the AI answer only what a test tells them to. */
vi.mock("~/lib/messaging", async (original) => ({
  ...(await original<object>()),
  sendMessage: vi.fn<(type: string, data?: unknown) => Promise<unknown>>(),
}));
vi.mock("../lib/ai", async (original) => ({
  ...(await original<object>()),
  draftFor: vi.fn<() => Promise<{ text: string }>>(() =>
    Promise.resolve({ text: "" }),
  ),
}));
vi.mock("../lib/survey", async (original) => ({
  ...(await original<object>()),
  checkSurvey: vi.fn<() => Promise<boolean>>(() => Promise.resolve(false)),
}));
vi.mock("./panel/shared", async (original) => ({
  ...(await original<object>()),
  tinderTab: () => Promise.resolve({ id: 1 }),
}));

/** The background, as it is: it keeps what went out. */
const background = (type: string, data?: unknown) =>
  type === Message.OUTBOX
    ? runOutboxOp(data as OutboxOp)
    : Promise.resolve(null);

const NOW = new Date(2026, 11, 24, 10, 0).getTime();
const HOUR = 3_600_000;
const DRAFT = "Coffee sounds perfect, any favorite spot?";
const SATURDAY = new Date(2026, 11, 26, 19, 0).toISOString();

const person = (
  matchId: string,
  name: string,
  more: Partial<Conversation> = {},
): Conversation => ({
  matchId,
  name,
  messages: [
    { role: "me", content: "Great, went hiking. Yours?" },
    { role: "them", content: "Lazy one, lots of coffee :)" },
  ],
  updatedAt: NOW - 60_000,
  ...more,
});

const lea = person("lea", "Lea", {
  draft: { text: DRAFT, at: NOW, options: [DRAFT, "How about Saturday?"] },
});
const mia = person("mia", "Mia", {
  messages: [{ role: "them", content: "Saturday works!" }],
  date: { stage: "proposed", at: NOW, when: SATURDAY, place: "Café Sol" },
});
const sara = person("sara", "Sara", {
  date: { stage: "confirmed", at: NOW, when: SATURDAY, place: "Museum café" },
});
/** They agreed, but no day YOVLO can read yet. */
const tom = person("tom", "Tom", {
  date: { stage: "confirmed", at: NOW, when: "Sat 7 pm" },
});

const nav: Nav = {
  tab: "today",
  detail: null,
  go: () => undefined,
  open: () => undefined,
  back: () => undefined,
};

let root: Root;
let host: HTMLElement;

const show = async (
  screen: ReactNode,
  conversations: Conversation[],
  stored: Record<string, unknown> = {},
) => {
  await browserStorage.setItems(
    Object.entries({
      settings: { onboarded: true, disclosureAccepted: 1, locale: "en" },
      conversations,
      ...stored,
    }).map(([key, value]) => ({ key: `local:${key}` as const, value })),
  );
  await act(async () => {
    root.render(
      <NavContext.Provider value={nav}>{screen}</NavContext.Provider>,
    );
  });
  await act(() => vi.advanceTimersByTimeAsync(300));
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("chrome", fakeBrowser);
  vi.useFakeTimers({ now: NOW });
  fakeBrowser.reset();
  vi.mocked(sendMessage).mockImplementation(background);
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  unsentReplies.reset();
  unsentPlans.reset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The innermost element that holds exactly this text. */
const byText = (text: string, scope: Element = host) => {
  const found = [...scope.querySelectorAll("*")].filter(
    (el) => el.textContent?.trim() === text,
  );
  const last = found.at(-1);
  if (!last) throw new Error(`"${text}" is not on the screen`);
  return last;
};

/** The fill an element sits on: its own `bg-…`, else the nearest one around. */
const fillOf = (el: Element | null): string => {
  for (let at = el; at && at !== host; at = at.parentElement) {
    const fill = [...at.classList].find((c) => /^bg-[a-z]/.test(c));
    if (fill) return fill;
  }
  return "none";
};

const isOn = (el: Element) => el.getAttribute("aria-checked") === "true";

const hasIcon = (el: Element | null, name: string) =>
  Boolean(el?.querySelector(`svg.lucide-${name}`));

const peach = () =>
  [...host.querySelectorAll("*")].filter((el) =>
    [...el.classList].some((c) => /^bg-(draft|peach)/.test(c)),
  );

const MINUTE = 60_000;
const INVITE = "Dinner at Café Sol on Saturday at 7?";

/** One Send of `text` to Lea, `ago` ms back. */
const queued = (text: string, ago: number, more: Partial<Outbox> = {}) => ({
  outbox: { id: "1", matchId: "lea", text, at: NOW - ago, ...more },
  manualSends: { lea: [text] },
});
/** It went out `ago` ms back; Tinder's thread has not been read since. */
const landed = (text: string, ago: number, kind: "sent" | "invite") => ({
  outbox: null,
  manualSends: { lea: [text] },
  sends: {
    lea: [{ text, at: NOW - ago - 5_000, tried: true, thread: lea.messages }],
  },
  activity: [
    { kind, name: "Lea", matchId: "lea", via: "panel", at: NOW - ago },
  ],
});

type Look = "draft" | "sending" | "sent" | "unsure";

/** Every state of the send queue, and how a box with those words must look. */
const QUEUE: [
  string,
  Look,
  (text: string, kind: "sent" | "invite") => Record<string, unknown>,
][] = [
  ["nothing sent", "draft", () => ({})],
  ["queued", "sending", (text) => queued(text, 5_000)],
  ["being typed", "sending", (text) => queued(text, 5_000, { tried: true })],
  [
    "typed, never seen in the thread",
    "unsure",
    (text) => queued(text, 2 * MINUTE, { tried: true }),
  ],
  [
    "typed an hour ago, never seen",
    "unsure",
    (text) => queued(text, HOUR, { tried: true }),
  ],
  ["queued, never picked up", "draft", (text) => queued(text, 2 * MINUTE)],
  [
    "refused by Tinder",
    "draft",
    (text) => queued(text, 5_000, { tried: true, failed: true }),
  ],
  [
    "stopped by Pause",
    "draft",
    (text) => ({
      ...queued(text, 5_000),
      automation: { paused: true, pausedAt: NOW - 1_000 },
    }),
  ],
  ["sent just now", "sent", (text, kind) => landed(text, 5_000, kind)],
  [
    "sent 5 minutes ago",
    "sent",
    (text, kind) => landed(text, 5 * MINUTE, kind),
  ],
  [
    "sent an hour ago, never seen in the thread",
    "unsure",
    (text, kind) => landed(text, HOUR, kind),
  ],
  [
    "another chat's message on its way",
    "draft",
    (text) => ({
      outbox: { ...queued(text, 5_000).outbox, matchId: "mia" },
    }),
  ],
];

const DRAFTED = NOW - 2 * HOUR;
describe("not sent yet is peach", () => {
  it("a draft: peach, a pencil and the words", async () => {
    await show(<ChatScreen matchId="lea" />, [lea]);
    expect(fillOf(host.querySelector("textarea"))).toBe("bg-draft");
    const label = byText("Draft, not sent");
    expect(hasIcon(label, "pencil")).toBe(true);
    // The state is read out with the box, not only shown above it.
    expect(
      host.querySelector("textarea")?.getAttribute("aria-describedby"),
    ).toContain(label.id);
  });

  it("an empty reply box is not a draft", async () => {
    await show(<ChatScreen matchId="mia" />, [mia]);
    expect(fillOf(host.querySelector("textarea"))).not.toBe("bg-draft");
    expect(host.textContent).not.toContain("not sent");
  });

  it("an invitation: peach, a pencil and the words", async () => {
    const retry = {
      id: "1",
      matchId: "lea",
      text: "Café Sol on Saturday?",
      at: NOW,
      failed: true,
      plan: { when: SATURDAY, place: "Café Sol" },
    } satisfies Outbox;
    await show(<PlanDate matchId="lea" retry={retry} />, [lea]);
    const box = host.querySelector("textarea");
    expect(box?.value).toBe("Café Sol on Saturday?");
    expect(fillOf(box)).toBe("bg-draft");
    expect(hasIcon(byText("Invitation, not sent"), "pencil")).toBe(true);
  });

  it("an invitation drafted in the chat says so", async () => {
    await show(<ChatScreen matchId="lea" />, [
      { ...lea, draft: { text: "Dinner?", at: NOW, kind: "date" } },
    ]);
    expect(byText("Invitation, not sent")).toBeTruthy();
  });

  it("a message Autopilot leaves to you is marked once, with the reason", async () => {
    const text = "Dinner on Saturday at 7?";
    await show(
      <ChatScreen matchId="lea" />,
      [{ ...lea, draft: { text, at: NOW, kind: "date" } }],
      {
        settings: {
          onboarded: true,
          disclosureAccepted: 1,
          locale: "en",
          actions: { ...MODES.autopilot, askOut: "ask" },
        },
        autoRegion: { allowed: true, at: NOW },
      },
    );
    const why = [...host.querySelectorAll("p > span")].find((el) =>
      el.textContent?.includes("it waits for you to send this"),
    );
    expect(why).toBeTruthy();
    expect(hasIcon(byText("Invitation, not sent"), "pencil")).toBe(true);
    expect(peach()).toEqual([host.querySelector("textarea")]);
  });

  it("Autopilot's message while it waits, and nothing else on its card", async () => {
    await show(<AutoHoldBar />, [lea], {
      autoHold: {
        matchId: "lea",
        text: DRAFT,
        at: NOW,
      },
    });
    expect(fillOf(byText(DRAFT))).toBe("bg-draft");
    expect(peach()).toHaveLength(1);
  });

  it("a waiting reply sits on peach in its row on Today", async () => {
    await show(<Today />, [mia, lea]);
    expect(fillOf(byText(DRAFT))).toBe("bg-draft");
  });

  it("the reply in a date to confirm has a pencil and the words", async () => {
    await show(<Today />, [{ ...mia, draft: lea.draft }]);
    expect(fillOf(byText(DRAFT))).toBe("bg-draft");
    const label = byText("Draft, not sent");
    expect(fillOf(label)).toBe("bg-draft");
    expect(hasIcon(label, "pencil")).toBe(true);
  });

  it.each(QUEUE)("the next move, %s: %s", async (_, look, stored) => {
    const c = { ...mia, matchId: "lea", name: "Lea" };
    await show(
      <Today />,
      [{ ...c, draft: { text: DRAFT, at: DRAFTED } }],
      stored(DRAFT, "sent"),
    );
    // Only words that are not out yet are called a draft.
    expect(host.textContent?.includes("Draft, not sent")).toBe(
      look === "draft",
    );
    expect(host.textContent?.includes(DRAFT)).toBe(look === "draft");
  });

  it("an opener that is ready on Matches, and nothing else there", async () => {
    await show(<Matches />, [
      person("ana", "Ana", {
        messages: [],
        draft: { text: "Hi Ana", at: NOW },
      }),
      person("noa", "Noa", { messages: [] }),
    ]);
    const opener = byText("Hi Ana");
    expect(fillOf(opener)).toBe("bg-draft");
    expect(peach()).toEqual([opener.parentElement]);
    expect(fillOf(byText("Noa"))).toBe("none");
  });

  it("in Chats the row says Ready with a pencil", async () => {
    await show(<Chats />, [lea]);
    const ready = byText("Ready");
    expect(fillOf(ready)).toBe("bg-draft");
    expect(hasIcon(ready, "pencil")).toBe(true);
  });
});

const them = (content: string) => ({ role: "them" as const, content });

/** Types over what the box holds, as a user would. */
const type = async (text: string) => {
  const box = host.querySelector("textarea")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )?.set?.call(box, text);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

const BOXES: ["reply" | "invitation" | "plan", string][] = [
  ["reply", DRAFT],
  ["invitation", INVITE],
  ["plan", INVITE],
];

/** Lea's box: a reply, an invitation in the chat, or the Plan a date form. */
const openBoxOf = async (
  kind: (typeof BOXES)[number][0],
  text: string,
  stored: Record<string, unknown>,
) => {
  if (kind === "plan")
    unsentPlans.set("lea", {
      kind: "dinner",
      place: "Café Sol",
      day: "2026-12-26",
      time: "19:00",
      text,
      written: text,
      sentAt: DRAFTED,
      reviewed: JSON.stringify(["dinner", SATURDAY, "Café Sol", 2]),
    });
  await show(
    kind === "plan" ? <PlanDate matchId="lea" /> : <ChatScreen matchId="lea" />,
    [
      person(
        "lea",
        "Lea",
        kind === "plan"
          ? {}
          : {
              draft: {
                text,
                at: DRAFTED,
                ...(kind === "invitation" && { kind: "date" as const }),
              },
            },
      ),
    ],
    stored,
  );
};

const sendButton = () =>
  [...host.querySelectorAll("button")].find((b) =>
    [en.chat.send, en.chat.sendInvite].includes(b.textContent?.trim() ?? ""),
  );

/** How the box is marked: fill, icon and words, and whether Send works. */
const boxNow = () => {
  const box = host.querySelector("textarea");
  const label = document.getElementById(
    box?.getAttribute("aria-describedby")?.split(" ")[0] ?? "",
  );
  const isPeach = fillOf(box) === "bg-draft";
  return {
    isPeach,
    words: label?.textContent?.trim(),
    icon: ["pencil", "check", "loader-circle"].find((x) => hasIcon(label, x)),
    saysNotSent: /, not sent/.test(host.textContent ?? ""),
    // A draft may wait its turn. Words that are out never go out twice.
    isSendOff: isPeach || sendButton()?.disabled === true,
  };
};

const looks = (look: Look, unsent: string) => ({
  isPeach: look === "draft",
  words: {
    draft: unsent,
    sending: en.chat.status.sending,
    sent: en.chat.status.sent,
    unsure: en.chat.yourMessage,
  }[look],
  icon: {
    draft: "pencil",
    sending: "loader-circle",
    sent: "check",
    unsure: undefined,
  }[look],
  saysNotSent: look === "draft",
  isSendOff: true,
});

describe.each(BOXES)("Send, in a box with a %s", (kind, text) => {
  const unsent =
    kind === "reply" ? en.chat.draftUnsent : en.plan.invitationUnsent;

  it.each(QUEUE)("%s: %s", async (_, look, stored) => {
    await openBoxOf(
      kind,
      text,
      stored(text, kind === "reply" ? "sent" : "invite"),
    );
    expect(host.querySelector("textarea")?.value).toBe(text);
    expect(boxNow()).toEqual(looks(look, unsent));

    // Other words are a new draft, whatever happened to the old ones.
    await type("Something else");
    expect(boxNow()).toEqual(looks("draft", unsent));
    await type(text);
    expect(boxNow()).toEqual(looks(look, unsent));
  });

  it("turns from sending to unsure while it is open", async () => {
    await openBoxOf(kind, text, queued(text, 50_000, { tried: true }));
    expect(boxNow()).toEqual(looks("sending", unsent));
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(boxNow()).toEqual(looks("unsure", unsent));
  });

  it("turns from sending to sent while it is open", async () => {
    await openBoxOf(kind, text, queued(text, 5_000, { tried: true }));
    await act(async () => {
      for (const [key, value] of Object.entries(landed(text, 0, "sent")))
        await browserStorage.setItem(`local:${key}`, value);
    });
    expect(boxNow()).toEqual(looks("sent", unsent));
  });
});

/** The Tinder tab types the queued Send and sees it land. */
const goesOut = () =>
  act(async () => {
    // Storage writes wait on timers: let them pass while this runs.
    await vi.advanceTimersByTimeAsync(300);
    const out = (async () => {
      const ref = (await storage.getOutbox())!;
      await runOutboxOp({ kind: "claim", ref });
      const c = (await storage.getConversations()).find(
        (x) => x.matchId === ref.matchId,
      )!;
      await storage.markSent(c, false, "panel", ref.as);
      await runOutboxOp({ kind: "replace", ref, next: null });
    })();
    await vi.advanceTimersByTimeAsync(300);
    await out;
  });

/** The three lists, each with Lea's reply (or opener) in it. */
const LISTS: [string, ReactNode, Conversation["messages"], RegExp][] = [
  ["Chats", <Chats key="c" />, lea.messages, /Ready/],
  ["Today", <Today key="t" />, lea.messages, /reply to Lea is ready/i],
  ["Matches", <Matches key="m" />, [], /Opener ready \(1\)/],
];

describe.each(LISTS)("Lea's reply on %s", (_, screen, messages, ready) => {
  const chat = { ...lea, messages, draft: { text: DRAFT, at: DRAFTED } };
  const row = () => host.textContent ?? "";

  it.each(QUEUE)("%s: %s", async (__, look, stored) => {
    await show(screen, [chat], stored(DRAFT, "sent"));
    const isDraft = look === "draft";
    expect(ready.test(row())).toBe(isDraft);
    expect(peach().length > 0).toBe(isDraft);
    // Nor is it asked for again in other words.
    if (!isDraft) expect(row()).not.toMatch(/Ready|ready|Reply to Lea|say hi/);
  });

  it("agrees with the box on words of your own", async () => {
    await show(<ChatScreen matchId="lea" />, [chat]);
    await type("My own words");
    await act(async () => sendButton()?.click());
    await goesOut();
    await show(screen, [chat]);
    expect(ready.test(row())).toBe(false);
    expect(peach()).toEqual([]);
    await show(<ChatScreen matchId="lea" />, [chat]);
    expect(boxNow()).toEqual(looks("sent", en.chat.draftUnsent));
  });

  it("is a draft again once its Send expires", async () => {
    await show(screen, [chat], queued(DRAFT, 50_000));
    expect(ready.test(row())).toBe(false);
    // Never picked up: it surely failed, so it is a draft again.
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(ready.test(row())).toBe(true);
  });
});

it.each([
  ["Chats", <Chats key="c" />, lea.messages],
  ["Matches", <Matches key="m" />, []],
])(
  "an unsure reply on %s points to the check, in plain style",
  async (_, screen, messages) => {
    await show(
      screen,
      [{ ...lea, messages, draft: { text: DRAFT, at: DRAFTED } }],
      queued(DRAFT, HOUR, { tried: true }),
    );
    expect(fillOf(byText(en.chat.status.unsure))).toBe("none");
  },
);

describe("a message that is out is never peach", () => {
  /** The panel is closed (its memory is gone) and opened on Lea's chat. */
  const reopen = async (conversations: Conversation[]) => {
    await act(async () => root.render(null));
    unsentReplies.reset();
    await show(<ChatScreen matchId="lea" />, conversations);
  };

  it.each([
    ["the draft", null, DRAFT],
    ["another option", "How about Saturday?", "How about Saturday?"],
    ["your own words", null, "My own words"],
  ])("%s stays out in a reopened panel", async (_, option, text) => {
    const chats = [{ ...lea, draft: { ...lea.draft!, at: DRAFTED } }];
    await show(<ChatScreen matchId="lea" />, chats);
    if (option)
      await act(async () => (byText(option) as HTMLButtonElement).click());
    else await type(text);
    await act(async () => sendButton()?.click());
    await goesOut();
    await reopen(chats);
    expect(host.querySelector("textarea")?.value).toBe(text);
    expect(boxNow()).toEqual(looks("sent", en.chat.draftUnsent));

    // Never "Sent" for ever, and never one tap from going out again.
    vi.setSystemTime(Date.now() + 11 * MINUTE);
    await reopen(chats);
    expect(host.querySelector("textarea")?.value).toBe(text);
    expect(boxNow()).toEqual(looks("unsure", en.chat.draftUnsent));
    await show(<Today />, chats);
    expect(fillOf(byText(en.chat.status.unsure))).toBe("none");

    // The user looked: the words are a draft again, and can go out.
    await runOutboxOp({ kind: "checked", matchId: "lea", text });
    await reopen(chats);
    expect(host.querySelector("textarea")?.value).toBe(text);
    expect(boxNow()).toEqual({
      ...looks("draft", en.chat.draftUnsent),
      isSendOff: true,
    });
    expect(sendButton()?.disabled).toBe(false);
  });

  it("three replies to your opener free the box for the next draft", async () => {
    const opener = { ...lea, messages: [], draft: undefined };
    await show(<ChatScreen matchId="lea" />, [opener]);
    await type("Hey you");
    await act(async () => sendButton()?.click());
    await goesOut();
    await show(<ChatScreen matchId="lea" />, [
      {
        ...lea,
        messages: [
          { role: "me", content: "Hey you" },
          them("Hey!"),
          them("Nice profile"),
          them("Coffee sometime?"),
        ],
        draft: { text: "Sure, Saturday?", at: Date.now() },
      },
    ]);
    expect(host.querySelector("textarea")?.value).toBe("Sure, Saturday?");
    expect(boxNow()).toEqual(looks("draft", en.chat.draftUnsent));
  });

  it("Autopilot's unsure message is something to check on Today", async () => {
    const chats = [
      { ...lea, autoTried: [DRAFT], draft: { text: DRAFT, at: DRAFTED } },
    ];
    await show(<Today />, chats, {
      sends: {
        lea: [
          {
            text: DRAFT,
            at: NOW - 3 * HOUR,
            tried: true,
            auto: true,
            thread: lea.messages,
          },
        ],
      },
    });
    expect(byText(en.chat.status.unsure)).toBeTruthy();
    expect(host.textContent).not.toContain(en.today.caughtUp);
    await reopen(chats);
    expect(boxNow()).toEqual(looks("unsure", en.chat.draftUnsent));
  });

  it("a draft that was edited before Send is still a draft", async () => {
    const { activity } = landed("Edited", 5_000, "sent");
    await show(
      <ChatScreen matchId="lea" />,
      [{ ...lea, draft: { text: DRAFT, at: DRAFTED } }],
      {
        manualSends: { lea: [DRAFT, "Edited"] },
        activity: activity.map((a) => ({ ...a, as: "edited" })),
      },
    );
    expect(boxNow()).toEqual(looks("draft", en.chat.draftUnsent));
  });

  it("yours is the sent color, theirs the quiet one", async () => {
    await show(<ChatScreen matchId="mia" />, [
      { ...mia, messages: lea.messages },
    ]);
    expect(fillOf(byText("Great, went hiking. Yours?"))).toBe("bg-sent");
    expect(fillOf(byText("Lazy one, lots of coffee :)"))).toBe("bg-theirs");
  });
});

describe("a plan is peach until it is confirmed, then green", () => {
  it("a pending date has a peach label with a clock", async () => {
    await show(<Dates />, [mia]);
    const label = byText("Pending");
    expect(fillOf(label)).toBe("bg-draft");
    expect(hasIcon(label, "clock")).toBe(true);
  });

  it.each([
    ["Dates", <Dates key="d" />],
    ["Chats", <Chats key="c" />],
    ["Plan a date", <PlanDate key="p" matchId="tom" />],
  ])("Yes · day open is peach with a clock on %s", async (_, screen) => {
    await show(screen, [tom]);
    const label = byText("Yes · day open");
    expect(fillOf(label)).toBe("bg-draft");
    expect(hasIcon(label, "clock")).toBe(true);
  });

  it("the next move shows the waiting plan as one peach box", async () => {
    await show(<Today />, [mia]);
    const label = byText("Your plan, not confirmed");
    expect(fillOf(label)).toBe("bg-draft");
    expect(hasIcon(label, "clock")).toBe(true);
    expect(label.parentElement?.textContent).toMatch(
      /Sat, Dec 26, 7:00\sPM · Café Sol$/,
    );
    expect(label.parentElement?.children).toHaveLength(2);
    // The card itself is an outline, not an ink fill.
    expect(fillOf(byText("Confirm the date with Mia"))).toBe("bg-card");
  });

  it("a second date to confirm says Pending on Today", async () => {
    await show(<Today />, [
      mia,
      { ...mia, matchId: "zoe", name: "Zoe", updatedAt: NOW - HOUR },
    ]);
    const label = byText("Pending");
    expect(fillOf(label)).toBe("bg-draft");
    expect(hasIcon(label, "clock")).toBe(true);
    expect(
      host.querySelector('[data-match="zoe"], [data-match="mia"]')?.textContent,
    ).toContain("Pending");
  });

  it("the Summary in Plan a date is peach and says it is not confirmed", async () => {
    await show(<PlanDate matchId="mia" />, [mia]);
    expect(fillOf(byText("Saturday, December 26 at 7:00 PM"))).toBe("bg-draft");
    expect(hasIcon(byText("Your plan, not confirmed"), "clock")).toBe(true);
  });

  it("the Summary of a confirmed date turns peach only once it changes", async () => {
    await show(<PlanDate matchId="sara" />, [sara]);
    expect(fillOf(byText("Saturday, December 26 at 7:00 PM"))).toBe(
      "bg-success",
    );
    const nine = [...host.querySelectorAll("button")].find((b) =>
      /^9\sPM$/.test(b.textContent ?? ""),
    );
    await act(async () => nine?.click());
    expect(fillOf(byText("Saturday, December 26 at 9:00 PM"))).toBe("bg-draft");
  });

  it("a confirmed date is green with a check, up close on Dates", async () => {
    await show(<Dates />, [sara]);
    expect(fillOf(byText("Museum café"))).toBe("bg-success");
    expect(hasIcon(byText("Confirmed"), "check")).toBe(true);
    expect(peach()).toEqual([]);
  });

  it.each([
    ["Chats", <Chats key="c" />],
    ["Today", <Today key="t" />],
    ["Plan a date", <PlanDate key="p" matchId="sara" />],
  ])("a confirmed date is green with a check on %s", async (_, screen) => {
    await show(screen, [sara]);
    const label = [...host.querySelectorAll("span")].find(
      (el) => el.textContent?.trim() === "Confirmed" && hasIcon(el, "check"),
    );
    expect(fillOf(label ?? null)).toBe("bg-success");
  });
});

describe("what you picked is ink", () => {
  it("every picked option in Plan a date", async () => {
    await show(<PlanDate matchId="mia" />, [mia]);
    const picked = [
      ...host.querySelectorAll('[role="radio"][aria-checked="true"]'),
    ];
    expect(picked).toHaveLength(3);
    for (const el of picked) expect(fillOf(el)).toBe("bg-primary");
  });

  it("a picked choice card", async () => {
    await show(<ChoiceCard on title="Copilot" onPick={() => undefined} />, []);
    expect(fillOf(host.querySelector('[role="radio"]'))).toBe("bg-primary");
  });

  it("a picked opener in First Impression", async () => {
    vi.mocked(sendMessage).mockResolvedValue({ name: "Ana", text: "Hiker" });
    vi.mocked(draftFor).mockResolvedValue({
      text: "Which trail?",
      options: ["Which trail?", "Coffee after?"],
    });
    await show(<FirstImpression />, []);
    await act(async () => host.querySelector("button")?.click());
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(fillOf(byText("Which trail?"))).toBe("bg-primary");
    expect(fillOf(byText("Coffee after?"))).not.toMatch(/primary|draft/);
    expect(peach()).toEqual([]);
  });

  it("the picked score and reason in the survey", async () => {
    vi.mocked(checkSurvey).mockResolvedValueOnce(true);
    await show(<TesterSurvey />, []);
    const picks = () => [
      ...host.querySelectorAll<HTMLElement>('[role="radio"]'),
    ];
    await act(async () => picks()[8]?.click());
    await act(async () => picks()[11]?.click());
    expect(picks().filter(isOn)).toHaveLength(2);
    for (const el of picks())
      expect(fillOf(el)).toBe(isOn(el) ? "bg-primary" : "bg-card");
    expect(peach()).toEqual([]);
  });

  it("the ask YOVLO marks is outlined, never peach", async () => {
    await show(<ChatScreen matchId="kim" />, [
      person("kim", "Kim", {
        messages: [
          { role: "me", content: "Do you have Instagram?" },
          { role: "them", content: "Yes! What's your Instagram? 😊" },
        ],
      }),
    ]);
    const marked = [...host.querySelectorAll("button")].filter((b) =>
      b.classList.contains("border-primary"),
    );
    expect(marked).toHaveLength(1);
    expect(marked[0]?.textContent).toContain("Instagram");
    expect(fillOf(marked[0] ?? null)).toBe("bg-card");
  });
});

describe("the rest is never peach", () => {
  it("pages with nothing waiting have no peach at all", async () => {
    const quiet = person("noa", "Noa", { updatedAt: NOW - HOUR });
    for (const screen of [
      <Today key="t" />,
      <Chats key="c" />,
      <ChatScreen key="m" matchId="noa" />,
    ]) {
      await show(screen, [quiet], { aiOk: false });
      expect(peach().map((el) => el.outerHTML)).toEqual([]);
    }
  });

  it("people are plain rows; a possible scam keeps its red outline", async () => {
    await show(<Chats />, [
      lea,
      person("jess", "Jess", {
        messages: [
          {
            role: "them",
            content: "Add me on WhatsApp +1 555 010 2030, I trade crypto",
          },
        ],
      }),
    ]);
    const row = (id: string) => host.querySelector(`[data-match="${id}"]`);
    expect(fillOf(row("lea"))).toBe("none");
    expect(row("lea")?.className).not.toContain("destructive");
    expect(row("jess")?.className).toContain("border-destructive");
  });
});
