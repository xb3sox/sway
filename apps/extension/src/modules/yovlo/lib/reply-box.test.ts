import { describe, expect, it } from "vitest";

import {
  afterArrival,
  hasArrived,
  onNewDraft,
  openBox,
  pageThread,
  syncDraft,
  wordsToRestore,
} from "./reply-box";

describe("onNewDraft", () => {
  it("keeps the user's edit when a draft arrives by itself", () => {
    expect(
      onNewDraft({
        text: "Coffee too, my treat",
        base: "Coffee too.",
        next: "Tea, actually.",
        asked: false,
      }),
    ).toEqual({ text: "Coffee too, my treat", base: "Coffee too." });
  });

  it("keeps words typed into an empty box", () => {
    expect(
      onNewDraft({ text: "hey", base: undefined, next: "Hi!", asked: false }),
    ).toEqual({ text: "hey", base: undefined });
  });

  it("replaces an untouched draft with the new one", () => {
    expect(
      onNewDraft({
        text: "Coffee too.",
        base: "Coffee too.",
        next: "Tea, actually.",
        asked: false,
      }),
    ).toEqual({ text: "Tea, actually.", base: "Tea, actually." });
  });

  it("replaces an edit when the user asked for a new draft", () => {
    expect(
      onNewDraft({
        text: "Coffee too, my treat",
        base: "Coffee too.",
        next: "Tea, actually.",
        asked: true,
      }),
    ).toEqual({ text: "Tea, actually.", base: "Tea, actually." });
  });

  it("keeps an unsent edit when the draft is removed", () => {
    expect(
      onNewDraft({
        text: "Coffee too, my treat",
        base: "Coffee too.",
        next: undefined,
        asked: false,
      }),
    ).toEqual({ text: "Coffee too, my treat", base: "Coffee too." });
  });

  it("clears the box when the draft is removed and nothing was typed", () => {
    expect(
      onNewDraft({ text: " ", base: undefined, next: undefined, asked: false }),
    ).toEqual({ text: "", base: undefined });
  });
});

describe("syncDraft", () => {
  it("counts a request once: a later auto-draft keeps the edit", () => {
    const request = { way: "auto" };
    // Tap Draft with an empty box: the asked draft fills it.
    let box = syncDraft(
      { text: "", base: undefined, spent: null },
      { next: "Coffee too.", request },
    );
    expect(box).toEqual({
      text: "Coffee too.",
      base: "Coffee too.",
      spent: request,
    });
    // The user edits; a new message removes the stored draft.
    box = syncDraft(
      { ...box, text: "Coffee too, my treat" },
      { next: undefined, request },
    );
    expect(box.text).toBe("Coffee too, my treat");
    // An auto-draft arrives while the old request is still the latest one.
    box = syncDraft(box, { next: "Tea, actually.", request });
    expect(box.text).toBe("Coffee too, my treat");
  });

  it("lets a new request replace the edit", () => {
    const first = { way: "auto" };
    const box = syncDraft(
      { text: "my own words", base: "Coffee too.", spent: first },
      { next: "Tea, actually.", request: { way: "auto" } },
    );
    expect(box.text).toBe("Tea, actually.");
  });

  it("treats a change with no request as unasked", () => {
    const box = syncDraft(
      { text: "my own words", base: "Coffee too.", spent: null },
      { next: "Tea, actually.", request: null },
    );
    expect(box.text).toBe("my own words");
  });
});

describe("openBox", () => {
  const draft = { text: "Coffee?", options: ["Coffee?", "Saturday?"] };

  it("brings back the words the user left", () => {
    expect(openBox(draft, { text: "Tea?", base: "Coffee?" })).toEqual({
      text: "Tea?",
      base: "Coffee?",
    });
  });

  it("brings back words typed with no draft at all", () => {
    expect(openBox(undefined, { text: "hey" }).text).toBe("hey");
  });

  it("keeps the option the user picked", () => {
    const picked = { text: "Saturday?", base: "Saturday?" };
    expect(openBox(draft, picked)).toEqual(picked);
  });

  it("drops an untouched suggestion that is no longer offered", () => {
    expect(openBox(draft, { text: "Old?", base: "Old?" }).text).toBe("Coffee?");
  });

  it("starts from the draft, or empty", () => {
    expect(openBox(draft).text).toBe("Coffee?");
    expect(openBox(undefined)).toEqual({ text: "", base: undefined });
  });
});

describe("wordsToRestore", () => {
  const mine = { text: "Tea?", base: "Coffee?" };

  it("offers back an edit that gets replaced", () => {
    expect(wordsToRestore(mine)).toEqual(mine);
  });

  it("still offers it after a second new draft", () => {
    expect(wordsToRestore({ text: "Draft", base: "Draft" }, mine)).toEqual(
      mine,
    );
  });

  it("offers nothing for an untouched text", () => {
    expect(wordsToRestore({ text: "Coffee?", base: "Coffee?" })).toBe(
      undefined,
    );
  });
});

const me = (content: string) => ({ role: "me", content });
const them = (content: string) => ({ role: "them", content });

describe("hasArrived", () => {
  const thread = [me("hey"), them("hi")];

  it("waits for the thread to show the words", () => {
    const sent = { text: "Tea?", thread };
    expect(hasArrived(thread, sent)).toBe(false);
    expect(hasArrived([...thread, them("Tea?")], sent)).toBe(false);
    expect(hasArrived([...thread, me("Tea?"), them("Yes")], sent)).toBe(true);
  });

  it("does not take an older message with the same words for it", () => {
    const sent = { text: "hey", thread };
    expect(hasArrived(thread, sent)).toBe(false);
    // Older history loads above what was known.
    expect(hasArrived([me("hey"), them("yo"), ...thread], sent)).toBe(false);
    expect(hasArrived([me("yo"), ...thread, me("hey")], sent)).toBe(true);
  });

  it("knows a message whose line breaks Tinder shows its own way", () => {
    const sent = { text: "Tea?\nOr coffee?", thread };
    expect(hasArrived([...thread, me("Tea?Or coffee?")], sent)).toBe(true);
  });

  it("finds the end of a thread that starts later than it did", () => {
    const sent = { text: "Tea?", thread };
    expect(hasArrived([them("hi")], sent)).toBe(false);
    expect(hasArrived([them("hi"), me("Tea?")], sent)).toBe(true);
    expect(hasArrived([them("yo"), me("Tea?")], sent)).toBe(false);
  });

  it("does not take an older copy of the thread for a newer one", () => {
    const known = [them("ok"), me("where?"), them("here"), them("ok")];
    const sent = { text: "where?", thread: known };
    expect(hasArrived(known.slice(0, 3), sent)).toBe(false);
    expect(hasArrived([...known, me("where?")], sent)).toBe(true);
    // Only the end was loaded: the same word starts it.
    expect(hasArrived([them("ok"), me("where?")], sent)).toBe(false);
    expect(hasArrived([them("ok"), me("where?"), them("yes")], sent)).toBe(
      true,
    );
  });

  it("looks only at the end when no thread was known", () => {
    const sent = { text: "hey", thread: [] };
    const old = [me("hey"), them("a"), them("b"), them("c")];
    expect(hasArrived(old, sent)).toBe(false);
    expect(hasArrived([me("hey")], sent)).toBe(true);
  });
});

describe("pageThread", () => {
  const synced = [them("ok"), me("where?"), them("ok")];

  it("fills in what the page has not read yet", () => {
    expect(pageThread([them("ok")], synced)).toEqual(synced);
    expect(pageThread([them("ok"), them("here")], synced)).toEqual([
      ...synced,
      them("here"),
    ]);
  });

  it("never goes back behind what is synced", () => {
    const known = [them("ok"), me("where?"), them("here")];
    // Only their new "ok" was read: it is not the first one.
    expect(pageThread([them("ok")], known)).toEqual(known);
    expect(pageThread([them("ok"), me("where?")], known)).toEqual(known);
    expect(pageThread([them("hi"), them("ok")], known)).toEqual(known);
    expect(pageThread([], known)).toEqual(known);
  });

  it("does not double what the page shows in full", () => {
    const page = [them("ok"), me("ok"), them("ok")];
    expect(pageThread(page, [me("ok"), them("ok")])).toEqual(page);
  });

  it("goes by the page when it shows more, or nothing in common", () => {
    const more = [them("hi"), ...synced, them("here")];
    expect(pageThread(more, synced)).toEqual(more);
    expect(pageThread([them("new")], synced)).toEqual([them("new")]);
    expect(pageThread([them("new")], [])).toEqual([them("new")]);
  });
});

describe("afterArrival", () => {
  const sent = { text: "Coffee too, my treat", thread: [] };

  it("empties the box once an edited reply was sent", () => {
    expect(
      afterArrival(
        { text: "Coffee too, my treat ", base: "Coffee too." },
        sent,
      ),
    ).toEqual({ text: "", base: undefined, previous: undefined });
  });

  it("shows the next draft after a sent edit, not the sent words", () => {
    expect(
      afterArrival({ text: sent.text, base: "Coffee too." }, sent, "Saturday?"),
    ).toEqual({ text: "Saturday?", base: "Saturday?", previous: undefined });
  });

  it("keeps words typed since, and other words on offer", () => {
    const newer = { text: "And you?", base: undefined };
    expect(afterArrival({ ...newer, previous: sent }, sent)).toEqual({
      ...newer,
      previous: undefined,
    });
    const mine = { text: "Tea?", base: undefined };
    expect(
      afterArrival({ text: sent.text, previous: mine }, sent).previous,
    ).toEqual(mine);
  });
});
