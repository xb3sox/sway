import { describe, expect, it } from "vitest";

import { onNewDraft, syncDraft } from "./reply-box";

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
