import type { PageExtraction } from "~/lib/messaging";

/**
 * Tinder platform adapter. Selectors come from live-DOM reconnaissance
 * (2026-11; see docs/ARCHITECTURE.md "Chrome extension"): tinder.com ships
 * deterministic BEM-ish blocks (`messageListItem`, `chatProfile`, `msg`) and
 * strong ARIA, so the adapter avoids positional/hash classes. All anchors
 * are pinned by the fixture test (platforms/test/tinder.test.ts) and must be
 * re-verified whenever Tinder ships a redesign.
 *
 * The adapter is strictly read-only: it traverses text that is already
 * visible to the user. No clicking, no typing, no network calls.
 */

export const TINDER_MATCH_PATTERNS = [
  "https://tinder.com/*",
  "https://*.tinder.com/*",
];

export type TinderPageType = "conversation" | "matches" | "profile" | "other";

/** Conversation URLs carry a 24-hex match id; bare /app/messages is a tab. */
const CONVERSATION_URL_RE = /\/app\/messages\/[0-9a-fA-F]{24}/;

export const detectTinderPage = (url: string): TinderPageType => {
  if (CONVERSATION_URL_RE.test(url)) {
    return "conversation";
  }

  if (url.includes("/app/profile")) {
    return "profile";
  }

  return url.includes("/app") ? "matches" : "other";
};

const MAX_MESSAGES = 100;

const text = (element: Element | null) => element?.textContent?.trim() ?? "";

/**
 * Reads the visible conversation thread. Message attribution uses the
 * visually-hidden role marker inside each article ("You:" vs "{Name}:"),
 * which survives styling changes; the received-bubble class is the fallback.
 * Media messages carry no text node and are skipped.
 */
export const extractTinderPage = (
  doc: Document,
  url: string,
): PageExtraction => {
  const pageType = detectTinderPage(url);

  if (pageType === "conversation") {
    const articles = [
      ...doc.querySelectorAll<HTMLElement>(
        'ol[aria-label="Messages"] div[role="article"]',
      ),
    ].slice(-MAX_MESSAGES);

    const messages: Array<{
      role: "me" | "them";
      content: string;
      sentAt?: string;
    }> = [];
    for (const article of articles) {
      const content = text(article.querySelector("div.msg span.text"));

      if (content.length === 0) {
        continue;
      }

      const role = articleRole(article);

      if (role !== "me" && role !== "them") {
        continue;
      }

      messages.push({
        role,
        content,
        sentAt:
          article.querySelector("time[datetime]")?.getAttribute("datetime") ??
          undefined,
      });
    }

    return {
      platform: "tinder",
      pageType,
      matchName: conversationMatchName(doc),
      bio: conversationBio(doc),
      messages,
      extractedAt: new Date().toISOString(),
    };
  }

  return {
    platform: "tinder",
    pageType,
    matchName: null,
    bio: null,
    messages: [],
    extractedAt: new Date().toISOString(),
  };
};

const articleRole = (article: HTMLElement) => {
  const marker = text(article.querySelector("strong.Hidden"));

  if (marker.startsWith("You")) {
    return "me";
  }

  if (marker.length > 0) {
    return "them";
  }

  // Fallback: my bubbles use the send background, theirs the received one.
  return article.querySelector('[class*="msgBackground--received"]')
    ? "them"
    : "me";
};

/**
 * The chat header nav is aria-labelled with the match name; the profile
 * card heading carries "{name} {age} years". Prefer the card (exact), fall
 * back to the "You matched with {name} on {date}" heading text.
 */
const conversationMatchName = (doc: Document) => {
  const cardHeading = doc.querySelector<HTMLElement>(
    "div.chatProfile h1[aria-label]",
  );

  if (cardHeading) {
    const label = cardHeading.getAttribute("aria-label") ?? "";
    const name = label.replace(/\s*\d+\s*years?$/, "").trim();

    if (name.length > 0) {
      return name;
    }
  }

  const header = text(
    doc.querySelector('section[id^="SC.chat_"] nav[aria-label] h1'),
  );
  const matched = header.match(/^You matched with (.+?) on /);

  return matched?.[1] ?? null;
};

/** The About section only renders when the match filled in a bio. */
const conversationBio = (doc: Document) => {
  const card = doc.querySelector(".chatProfile .profileCard__card");
  if (!card) {
    return null;
  }

  for (const section of card.querySelectorAll("section, div")) {
    const heading = text(section.querySelector("h2")).toLowerCase();

    if (heading.includes("about")) {
      const body = text(section).slice(heading.length).trim();

      return body.length > 0 ? body : null;
    }
  }

  return null;
};
