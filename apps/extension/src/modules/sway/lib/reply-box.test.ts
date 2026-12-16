import { describe, expect, it } from "vitest";

import { onNewDraft } from "./reply-box";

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

  it("clears the box when the draft is removed and nothing was typed", () => {
    expect(
      onNewDraft({ text: " ", base: undefined, next: undefined, asked: false }),
    ).toEqual({ text: "", base: undefined });
  });
});
