// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { nextAutoChat } from "./auto-draft";
import {
  CANARY_FAILS,
  NO_CANARY,
  canaryRound,
  canaryTick,
  selectorHealth,
} from "./canary";
import { checkDone } from "./checked.fake";
import { swipeAllowed } from "./engine";
import { clearedKey } from "./meetup";
import { MODES, storage } from "./storage";

import type { Conversation } from "./storage";

vi.mock("./secrets", () => import("./secrets.fake"));

const CHAT = "https://tinder.com/app/messages/0123456789abcdef01234567";
const RECS = "https://tinder.com/app/recs";

/** Tinder's chat page as YOVLO reads it (live recon 2026-11), trimmed. */
const CHAT_HTML = `
  <main>
    <ol aria-label="Conversation">
      <div role="article"><div class="msg"><span class="text">hey</span></div></div>
    </ol>
    <form><textarea></textarea><button type="submit">Send</button></form>
  </main>`;

/** The same page after a Tinder redesign: new tags and roles. */
const MUTATED_HTML = `
  <div id="app">
    <ul data-list="thread">
      <li class="bubble"><p>hey</p></li>
    </ul>
    <div contenteditable="true"></div><button>Send</button>
  </div>`;

const page = (html: string) => {
  document.body.innerHTML = html;
  return document;
};

const chat: Conversation = {
  matchId: "0123456789abcdef01234567",
  name: "Sam",
  messages: [{ role: "them", content: "hey" }],
  updatedAt: 0,
  draft: {
    text: "Hey Sam, beach or mountains?",
    at: 0,
    // The model cleared it of meeting: only the page check can stop it.
    cleared: clearedKey(
      { messages: [{ role: "them", content: "hey" }] },
      "Hey Sam, beach or mountains?",
    ),
  },
  triage: { category: "needs_reply", reason: "", at: 0 },
};

describe("selectorHealth", () => {
  it("passes every required selector on Tinder's chat page", () => {
    expect(selectorHealth(page(CHAT_HTML), CHAT)).toEqual({
      main: true,
      composer: true,
      thread: true,
    });
  });

  it("fails each selector the mutated chat page lacks", () => {
    expect(selectorHealth(page(MUTATED_HTML), CHAT)).toEqual({
      main: false,
      composer: false,
      thread: false,
    });
  });

  it("fails the thread when the list stays but its message markup changes", () => {
    const renamedText = CHAT_HTML.replace(
      '<span class="text">',
      '<span class="body">',
    );
    expect(selectorHealth(page(renamedText), CHAT).thread).toBe(false);
    const noArticles = `
      <main>
        <ol aria-label="Conversation">
          <li><p>hey</p></li><li><p>hi!</p></li><li><p>how are you?</p></li>
        </ol>
        <form><textarea></textarea><button type="submit">Send</button></form>
      </main>`;
    expect(selectorHealth(page(noArticles), CHAT).thread).toBe(false);
  });

  it("passes an empty new-match chat (a list with no messages yet)", () => {
    const empty = `
      <main>
        <ol aria-label="Conversation"><li>You matched with Sam</li></ol>
        <form><textarea></textarea><button type="submit">Send</button></form>
      </main>`;
    expect(selectorHealth(page(empty), CHAT).thread).toBe(true);
  });

  it("says nothing about a chat of photos and GIFs only", () => {
    const media = CHAT_HTML.replace(
      '<div class="msg"><span class="text">hey</span></div>',
      '<div><img src="data:," alt=""></div>',
    );
    expect(selectorHealth(page(media), CHAT)).toEqual({
      main: true,
      composer: true,
      thread: undefined,
    });
  });

  it("still fails changed text markup that sits beside an avatar", () => {
    const changed = CHAT_HTML.replace(
      '<div class="msg"><span class="text">hey</span></div>',
      '<img src="data:," alt=""><p>hey</p>',
    );
    expect(selectorHealth(page(changed), CHAT).thread).toBe(false);
  });

  it("checks only the app shell on the swipe stack", () => {
    expect(selectorHealth(page("<main></main>"), RECS)).toEqual({ main: true });
  });

  it("judges nothing outside the app (login, landing)", () => {
    expect(selectorHealth(page("<div></div>"), "https://tinder.com/")).toEqual(
      {},
    );
  });
});

describe("canaryTick", () => {
  beforeEach(() => fakeBrowser.reset());

  it(`pauses auto after ${CANARY_FAILS} failed ticks in a row, not before`, async () => {
    let canary = NO_CANARY;
    for (let i = 1; i < CANARY_FAILS; i++) {
      canary = await canaryTick(page(MUTATED_HTML), canary, CHAT);
      expect(await storage.getTinderChanged()).toBeNull();
    }
    canary = await canaryTick(page(MUTATED_HTML), canary, CHAT);
    expect((await storage.getTinderChanged())?.which).toBe("main");
  });

  it("a fresh tab's first pass clears a pause left by an older one", async () => {
    await storage.setTinderChanged({
      which: "thread",
      at: 1,
      failing: ["thread"],
    });
    await canaryTick(page(CHAT_HTML), NO_CANARY, CHAT);
    expect(await storage.getTinderChanged()).toBeNull();
  });

  it("a swipe-stack pass neither resets nor lifts a broken chat selector", async () => {
    const noThread = CHAT_HTML.replace(
      '<ol aria-label="Conversation">',
      "<ol>",
    );
    let canary = NO_CANARY;
    // The chat round: a short chat visit, then back to the stack, repeated.
    for (let i = 0; i < CANARY_FAILS; i++) {
      canary = await canaryTick(page(noThread), canary, CHAT);
      canary = await canaryTick(page("<main></main>"), canary, RECS);
    }
    expect((await storage.getTinderChanged())?.which).toBe("thread");
    canary = await canaryTick(page("<main></main>"), canary, RECS);
    expect((await storage.getTinderChanged())?.which).toBe("thread");
  });

  it("keeps the pause until every failed selector passed, across reloads", async () => {
    // main and thread both fail; main is the reported first one.
    const noMainNoThread = CHAT_HTML.replace("<main>", "<div>")
      .replace("</main>", "</div>")
      .replace('<ol aria-label="Conversation">', "<ol>");
    let canary = NO_CANARY;
    for (let i = 0; i < CANARY_FAILS; i++)
      canary = await canaryTick(page(noMainNoThread), canary, CHAT);
    expect(await storage.getTinderChanged()).toMatchObject({
      which: "main",
      failing: ["main", "thread"],
    });

    // A reload on the swipe stack: main passes, thread is still unchecked.
    await canaryTick(page("<main></main>"), NO_CANARY, RECS);
    expect((await storage.getTinderChanged())?.failing).toEqual(["thread"]);

    // A healthy chat page clears the rest.
    await canaryTick(page(CHAT_HTML), NO_CANARY, CHAT);
    expect(await storage.getTinderChanged()).toBeNull();
  });

  it("a passing tick resets the count and resumes auto", async () => {
    let canary = NO_CANARY;
    for (let i = 0; i < CANARY_FAILS; i++)
      canary = await canaryTick(page(MUTATED_HTML), canary, CHAT);
    canary = await canaryTick(page(CHAT_HTML), canary, CHAT);
    expect(canary).toEqual({ main: 0, composer: 0, thread: 0 });
    expect(await storage.getTinderChanged()).toBeNull();
  });

  it("with a mutated DOM: 0 sends, 0 swipes, drafts still allowed", async () => {
    await storage.setSettings({ actions: MODES.autopilot, autoTo: "both" });
    await checkDone();
    await storage.setAutoRegion(true);
    // Readable Tinder: autopilot would send and swipe.
    const before = await storage.getSettings();
    expect(nextAutoChat([chat], before, [])?.matchId).toBe(chat.matchId);
    expect(swipeAllowed(before, false, false)).toBe(true);

    let canary = NO_CANARY;
    for (let i = 0; i < CANARY_FAILS; i++)
      canary = await canaryTick(page(MUTATED_HTML), canary, CHAT);

    const settings = await storage.getSettings();
    expect(nextAutoChat([chat], settings, [])).toBeNull();
    expect(swipeAllowed(settings, false, false)).toBe(false);
    // Drafting still runs: auto becomes ask, never off.
    expect(settings.actions.chat).toBe("ask");
    // The user's own choice is kept for when Tinder is readable again.
    expect((await storage.getSavedSettings()).actions).toEqual(MODES.autopilot);
  });
});

describe("canaryRound", () => {
  beforeEach(() => fakeBrowser.reset());
  const OTHER = `${CHAT}ab`;

  it("never pauses for pages it only caught loading", async () => {
    let canary = NO_CANARY;
    for (let i = 0; i < CANARY_FAILS + 1; i++) {
      page("<div>Loading</div>");
      canary = await canaryRound(document, canary, {
        url: () => CHAT,
        settle: async () => void page(CHAT_HTML),
      });
    }
    expect(await storage.getTinderChanged()).toBeNull();
  });

  it("ignores a page the user already left", async () => {
    let canary = NO_CANARY;
    for (let i = 0; i < CANARY_FAILS + 1; i++) {
      let url = CHAT;
      canary = await canaryRound(page("<div>Loading</div>"), canary, {
        url: () => url,
        settle: async () => void (url = OTHER),
      });
    }
    expect(await storage.getTinderChanged()).toBeNull();
  });

  it("a hidden tab neither pauses nor lifts: only the one in view counts", async () => {
    const deps = {
      url: () => CHAT,
      settle: () => Promise.resolve(),
      hidden: () => true,
    };
    let canary = NO_CANARY;
    for (let i = 0; i < CANARY_FAILS + 1; i++)
      canary = await canaryRound(page(MUTATED_HTML), canary, deps);
    expect(await storage.getTinderChanged()).toBeNull();

    const paused = { which: "main", at: 1, failing: ["main"] } as const;
    await storage.setTinderChanged({ ...paused, failing: ["main"] });
    await canaryRound(page(CHAT_HTML), NO_CANARY, deps);
    expect(await storage.getTinderChanged()).toEqual(paused);
  });

  it("still pauses when the page stays broken", async () => {
    let canary = NO_CANARY;
    for (let i = 0; i < CANARY_FAILS; i++)
      canary = await canaryRound(page(MUTATED_HTML), canary, {
        url: () => CHAT,
        settle: () => Promise.resolve(),
      });
    expect((await storage.getTinderChanged())?.which).toBe("main");
  });
});
