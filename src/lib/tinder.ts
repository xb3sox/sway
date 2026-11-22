/**
 * Tinder DOM adapter. Selectors come from live recon (2026-11) and lean on
 * stable BEM-ish blocks + ARIA, never hashed utility classes. Read-only
 * unless an explicit swipe is requested by the engine.
 */

const COMPOSER = 'textarea[placeholder="Type a message"]';

export const isConversationPage = (url: string) =>
  /\/app\/messages\/[0-9a-fA-F]{24,}/.test(url);

export const isRecsPage = (url: string) =>
  new URL(url).pathname.startsWith("/app/recs");

/** The open thread's match name from the chat header nav. */
export const currentMatchName = (doc: Document) => {
  const nav = [
    ...doc.querySelectorAll(
      'nav[aria-label]:not([aria-label="Navigation Bar"])',
    ),
  ].at(-1);

  return nav?.getAttribute("aria-label")?.trim() ?? "";
};

export const tinderMatchId = (url: string) =>
  url.match(/\/app\/messages\/([0-9a-fA-F]{24,})/)?.[1] ?? "";

/** Extracts the visible thread of the open conversation, oldest first. */
export const extractThread = (doc: Document) => {
  const articles = [
    ...doc.querySelectorAll('ol[aria-label="Messages"] div[role="article"]'),
  ].slice(-100);

  return articles.flatMap((article) => {
    const content = article
      .querySelector("div.msg span.text")
      ?.textContent?.trim();

    if (!content) {
      return [];
    }

    const marker =
      article.querySelector("strong.Hidden")?.textContent?.trim() ?? "";
    const role: "me" | "them" = marker.startsWith("You")
      ? "me"
      : article.querySelector('[class*="msgBackground--received"]')
        ? "them"
        : "me";
    const sentAt =
      article.querySelector("time[datetime]")?.getAttribute("datetime") ??
      undefined;

    return [{ role, content, sentAt }];
  });
};

/** The discovery stack is present and a profile is showing. */
export const hasRecsCard = (doc: Document) =>
  /Open Profile|Super Like/i.test(doc.body.innerText) &&
  // Card photos render as CSS backgrounds (2026-11), older builds used <img>.
  Boolean(doc.querySelector('main img, main [style*="background-image"]'));

export const recsFingerprint = (doc: Document) =>
  (doc.querySelector("main")?.textContent ?? "").slice(0, 400);

export const recsProfileText = (doc: Document) =>
  doc.querySelector("main")?.textContent ?? "";

export const isOwnProfilePage = (url: string) =>
  new URL(url).pathname.startsWith("/app/profile");

/** Section headings on tinder profiles (own page and match cards). */
const SECTION = new Set([
  "Looking for",
  "About me",
  "Essentials",
  "Basics",
  "Lifestyle",
  "Interests",
  "My anthem",
  "My top artists",
  "Going Out",
  "Edit Info",
  "People would describe me as…",
  "Message me if you also love…",
  "Life’s too short to…",
]);

const isBoundary = (line: string) =>
  SECTION.has(line) || /^View all|% complete\)$/.test(line);

/**
 * Parses a tinder profile from its visible text (main.innerText): the
 * first line is "Name" + age, sections follow their heading line.
 * English tinder UI only — other UI languages yield empty sections.
 */
export const parseProfileText = (text: string) => {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const section = (heading: string) => {
    const start = lines.indexOf(heading);
    if (start < 0) return [];
    const out: string[] = [];
    for (const line of lines.slice(start + 1)) {
      if (isBoundary(line)) break;
      out.push(line);
    }
    return out;
  };

  return {
    name: (lines[0] ?? "").replace(/\s*\d+$/, ""),
    lookingFor: section("Looking for").find((l) => /\p{L}/u.test(l)) ?? "",
    bio: section("About me").join(" ").slice(0, 500),
    interests: section("Interests").slice(0, 12),
  };
};

export type SwipeDirection = "like" | "pass";

/** Uses the platform's own keyboard shortcut (← Nope, → Like). */
export const dispatchSwipe = (
  doc: Document,
  direction: SwipeDirection,
): void => {
  const key = direction === "like" ? "ArrowRight" : "ArrowLeft";

  for (const type of ["keydown", "keyup"] as const) {
    doc.dispatchEvent(
      new KeyboardEvent(type, { key, bubbles: true, cancelable: true }),
    );
  }
};

/** Composer text, or null when no composer is on screen. */
export const composerValue = (doc: Document) =>
  doc.querySelector<HTMLTextAreaElement>(COMPOSER)?.value ?? null;

export const composerRect = (doc: Document) => {
  const composer = doc.querySelector<HTMLTextAreaElement>(COMPOSER);

  if (!composer) {
    return null;
  }

  const rect = composer.getBoundingClientRect();
  return { top: rect.top, left: rect.left, width: rect.width };
};

/**
 * Types text into tinder's composer (React-safe) and, when send, presses
 * Enter. Only called by the auto-send executor (off by default).
 */
export const typeIntoComposer = (
  doc: Document,
  text: string,
  send: boolean,
): boolean => {
  const composer = doc.querySelector<HTMLTextAreaElement>(COMPOSER);

  if (!composer) {
    return false;
  }

  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    "value",
  )?.set;

  setter?.call(composer, text);
  composer.dispatchEvent(new Event("input", { bubbles: true }));

  if (send) {
    // tinder ignores synthetic Enter (2026-11); its form's Send button works.
    const button = composer
      .closest("form")
      ?.querySelector<HTMLButtonElement>('button[type="submit"]');

    if (button) {
      button.click();
    } else {
      composer.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
    }
  }

  return true;
};

export type ListBadge = {
  text: string;
  tone: "danger" | "primary" | "success";
} | null;

const BADGE_COLORS = {
  danger: "#ef4444",
  primary: "#8b5cf6",
  success: "#10b981",
} as const;

/**
 * Puts a small SWAY badge on each chat in tinder's own message list
 * (scam / draft ready / date), so the list itself shows what needs you.
 * Idempotent: one badge per link, updated in place.
 */
export const decorateMatchList = (
  doc: Document,
  badgeFor: (matchId: string, preview: string) => ListBadge,
) => {
  for (const link of doc.querySelectorAll<HTMLAnchorElement>(
    'a[href^="/app/messages/"]',
  )) {
    const host = link.querySelector('[id^="link-description-"]');
    if (!host) continue;

    let el = host.querySelector<HTMLSpanElement>("[data-sway-badge]");
    // Preview text without our own badge: lets unsynced chats be scanned too.
    const preview = [...host.childNodes]
      .filter((n) => n !== el)
      .map((n) => n.textContent ?? "")
      .join(" ");
    const badge = badgeFor(tinderMatchId(link.href), preview);

    if (!badge) {
      el?.remove();
      continue;
    }

    if (!el) {
      el = doc.createElement("span");
      el.dataset.swayBadge = "";
      host.prepend(el);
    }

    if (el.textContent !== badge.text) el.textContent = badge.text;
    el.style.cssText = `display:inline-block;margin-bottom:2px;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:600;line-height:16px;color:#fff;background:${BADGE_COLORS[badge.tone]}`;
  }
};
