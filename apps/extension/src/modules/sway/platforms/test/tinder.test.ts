// @vitest-environment jsdom

import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";

import { detectTinderPage, extractTinderPage } from "../tinder";
import fixtureHtml from "./tinder.fixture.html?raw";

const fixture = () => new JSDOM(fixtureHtml).window.document;

describe("detectTinderPage", () => {
  it("classifies conversation URLs by their 24-hex match id", () => {
    expect(
      detectTinderPage(
        "https://tinder.com/app/messages/614d3af97781dd0100876a90",
      ),
    ).toBe("conversation");
  });

  it("classifies the bare messages tab, recs, and profile", () => {
    expect(detectTinderPage("https://tinder.com/app/messages")).toBe("matches");
    expect(detectTinderPage("https://tinder.com/app/recs")).toBe("matches");
    expect(detectTinderPage("https://tinder.com/app/profile")).toBe("profile");
    expect(detectTinderPage("https://tinder.com/")).toBe("other");
  });
});

describe("extractTinderPage on the live-app fixture", () => {
  const CONVERSATION_URL =
    "https://tinder.com/app/messages/0000000000000000000000000000000000000001";

  it("reads the match name from the profile card heading", () => {
    const extraction = extractTinderPage(fixture(), CONVERSATION_URL);

    expect(extraction.platform).toBe("tinder");
    expect(extraction.pageType).toBe("conversation");
    expect(extraction.matchName).toBe("Test Match");
  });

  it("attributes every visible text message to the right side", () => {
    const extraction = extractTinderPage(fixture(), CONVERSATION_URL);

    expect(extraction.messages.length).toBeGreaterThan(0);
    expect(
      extraction.messages.every((message) => message.content.length > 0),
    ).toBe(true);
    // The fixture has a fixed 9-message sequence — pin the exact roles so a
    // total role-swap regression in articleRole cannot slip through.
    expect(extraction.messages.map((message) => message.role)).toEqual([
      "me",
      "them",
      "me",
      "me",
      "them",
      "me",
      "me",
      "me",
      "them",
    ]);
    // Original chronology is preserved for the import.
    expect(extraction.messages.every((message) => message.sentAt != null)).toBe(
      true,
    );
  });

  it("returns no messages for non-conversation pages", () => {
    const extraction = extractTinderPage(
      fixture(),
      "https://tinder.com/app/recs",
    );

    expect(extraction.pageType).toBe("matches");
    expect(extraction.messages).toHaveLength(0);
    expect(extraction.matchName).toBeNull();
  });
});
