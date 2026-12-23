import { describe, expect, it } from "vitest";

import {
  hasArrived,
  onNewDraft,
  openBox,
  sentWords,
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

  it("clears an edited reply once it was sent and its draft is gone", () => {
    expect(
      onNewDraft({
        text: "Coffee too, my treat ",
        base: "Coffee too.",
        next: undefined,
        asked: false,
        sent: "Coffee too, my treat",
      }),
    ).toEqual({ text: "", base: undefined });
  });

  it("shows the next draft after a sent edit, not the sent words", () => {
    expect(
      onNewDraft({
        text: "Coffee too, my treat",
        base: "Coffee too.",
        next: "Saturday works!",
        asked: false,
        sent: "Coffee too, my treat",
      }),
    ).toEqual({ text: "Saturday works!", base: "Saturday works!" });
  });

  it("keeps an unsent edit when the draft is removed", () => {
    expect(
      onNewDraft({
        text: "Coffee too, my treat",
        base: "Coffee too.",
        next: undefined,
        asked: false,
        sent: "an older message",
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

  it("offers nothing for an untouched or sent text", () => {
    expect(wordsToRestore({ text: "Coffee?", base: "Coffee?" })).toBe(
      undefined,
    );
    expect(wordsToRestore(mine, undefined, "Tea?")).toBe(undefined);
  });
});

describe("hasArrived", () => {
  const thread = [{ role: "me", content: "hey" }];

  it("waits for the thread to show the words", () => {
    const sent = sentWords(thread, "Tea?");
    expect(hasArrived(thread, sent)).toBe(false);
    expect(
      hasArrived([...thread, { role: "them", content: "Tea?" }], sent),
    ).toBe(false);
    expect(hasArrived([...thread, { role: "me", content: "Tea?" }], sent)).toBe(
      true,
    );
  });

  it("does not take an older message with the same words for it", () => {
    const sent = sentWords(thread, "hey");
    expect(hasArrived(thread, sent)).toBe(false);
    expect(hasArrived([...thread, ...thread], sent)).toBe(true);
  });
});
