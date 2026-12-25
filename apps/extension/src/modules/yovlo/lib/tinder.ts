/**
 * Tinder DOM adapter. Selectors come from live recon (2026-11) and lean on
 * stable BEM-ish blocks + ARIA, never hashed utility classes. Read-only
 * unless an explicit swipe is requested by the engine.
 */

/** The chat box: the textarea in the form that has a Send (submit) button.
 * Structure, not the English placeholder, so any Tinder language works. */
const findComposer = (doc: Document) =>
  [...doc.querySelectorAll<HTMLTextAreaElement>("form textarea")].find((t) =>
    t.closest("form")?.querySelector('button[type="submit"]'),
  ) ?? null;

export const isConversationPage = (url: string) =>
  /\/app\/messages\/[0-9a-fA-F]{24,}/.test(url);

/** A swipe stack: the main one, or an Explore hub's (/app/explore/<id>). */
export const isRecsPage = (url: string) =>
  /^\/app\/(recs|explore\/[^/]+)/.test(new URL(url).pathname);

/**
 * Where auto-swipe may act. Tinder also shows a hub's stack at the bare
 * /app/explore URL (live check 2026-11), so there a card must be on screen.
 */
export const isSwipePage = (doc: Document, url = doc.location.href) =>
  isRecsPage(url) ||
  (new URL(url).pathname === "/app/explore" && hasRecsCard(doc));

/**
 * Tinder's own labels, per UI language. English is from live recon
 * (2026-11); Arabic and Spanish are best-effort, not yet checked on a live
 * page. A miss only makes YOVLO do less (no swipe, no Super Like).
 */
const LABELS = {
  backToExplore: ["Back to Explore", "Volver a Explorar", "العودة إلى استكشاف"],
  openProfile: ["Open Profile", "Abrir perfil", "فتح الملف الشخصي"],
  superLike: ["Super Like", "سوبر لايك"],
  logIn: ["Log in", "Iniciar sesión", "تسجيل الدخول"],
};

const clean = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

/** The whole line is one of the labels (any case). */
const isLabel = (labels: string[], text: string) =>
  labels.some((l) => l.toLowerCase() === clean(text));

/** Starts with a label (an aria-label can add more, e.g. "Super Like, 3"). */
const startsWithLabel = (labels: string[], text: string) =>
  labels.some((l) => clean(text).startsWith(l.toLowerCase()));

/**
 * Tinder's logged-out landing page: outside /app (a signed-in user always
 * lands in /app/…) with a "Log in" control on screen. Read-only.
 */
export const isLoggedOutPage = (doc: Document, url = doc.location.href) =>
  !new URL(url).pathname.startsWith("/app") &&
  [...doc.querySelectorAll<HTMLElement>('button, a, [role="button"]')].some(
    (el) => isLabel(LABELS.logIn, el.textContent ?? ""),
  );

/**
 * Logged out (true), signed in (false: inside /app), or unknown (null: any
 * other page, e.g. /safety). Only a decisive page may update the flag.
 */
export const loggedOutState = (doc: Document, url = doc.location.href) =>
  isLoggedOutPage(doc, url)
    ? true
    : new URL(url).pathname.startsWith("/app")
      ? false
      : null;

/** Drops an Explore hub's header ("Back to Explore", hub name). */
export const withoutHubHeader = (text: string) => {
  const lines = text.split("\n");
  return isLabel(LABELS.backToExplore, lines[0] ?? "")
    ? lines.slice(2).join("\n")
    : text;
};

/** The stack's text, so the card's own name comes first. */
export const stackText = (doc: Document) =>
  withoutHubHeader(doc.querySelector("main")?.innerText ?? "");

/**
 * A card is open to its full profile (↑ on the stack). Hubs keep the same
 * URL, so read the page: an open card offers Block / Report (recon 2026-11).
 */
export const isCardOpen = (doc: Document) =>
  /^Report \S/m.test(doc.querySelector("main")?.innerText ?? "");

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
    // The list's label is translated ("Messages" only in English Tinder).
    ...doc.querySelectorAll('ol[aria-label] div[role="article"]'),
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
  showsCardControls(doc.body.innerText) &&
  // Card photos render as CSS backgrounds (2026-11), older builds used <img>.
  Boolean(doc.querySelector('main img, main [style*="background-image"]'));

/** The text shows a card's controls ("Open Profile", "Super Like"). */
export const showsCardControls = (text: string) => {
  const all = text.toLowerCase();
  return [...LABELS.openProfile, ...LABELS.superLike].some((l) =>
    all.includes(l.toLowerCase()),
  );
};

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
  // Arabic tinder UI (best-effort labels, not yet checked on a live page).
  "أبحث عن",
  "ابحث عن",
  "نبذة عني",
  "عني",
  "الاهتمامات",
  "اهتماماتي",
  "الأساسيات",
  "نمط الحياة",
]);

/** A heading in any UI language YOVLO reads (English first). */
const HEADINGS = {
  lookingFor: ["Looking for", "أبحث عن", "ابحث عن"],
  aboutMe: ["About me", "نبذة عني", "عني"],
  interests: ["Interests", "الاهتمامات", "اهتماماتي"],
};

const isBoundary = (line: string) =>
  SECTION.has(line) || /^View all|% complete\)$/.test(line);

/**
 * Parses a tinder profile from its visible text (main.innerText): the
 * first line is "Name" + age, sections follow their heading line.
 * English and Arabic tinder UI; other languages yield empty sections.
 */
export const parseProfileText = (text: string) => {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const section = (headings: string[]) => {
    const start = lines.findIndex((l) => headings.includes(l));
    if (start < 0) return [];
    const out: string[] = [];
    for (const line of lines.slice(start + 1)) {
      if (isBoundary(line)) break;
      out.push(line);
    }
    return out;
  };

  return {
    // Age after the name, in Western or Arabic-Indic digits.
    name: (lines[0] ?? "").replace(/\s*[\d٠-٩]+$/, ""),
    lookingFor:
      section(HEADINGS.lookingFor).find((l) => /\p{L}/u.test(l)) ?? "",
    bio: section(HEADINGS.aboutMe).join(" ").slice(0, 500),
    interests: section(HEADINGS.interests).slice(0, 12),
  };
};

export type SwipeDirection = "like" | "pass";

/**
 * Tinder's "out of likes" upsell (free accounts): a popup offering Plus,
 * Gold or Platinum. YOVLO reads it to stop; it never taps anything in it.
 */
const OUT_OF_LIKES =
  /out of likes|you'?re out of|unlimited likes|get tinder (plus|gold|platinum)|sin likes|likes ilimitados|consigue tinder (plus|gold|platinum)|نفدت الإعجابات|إعجابات غير محدودة/i;

export const isOutOfLikes = (text: string) => OUT_OF_LIKES.test(text);

export const likesGone = (doc: Document) =>
  [
    ...doc.querySelectorAll<HTMLElement>(
      '[role="dialog"], [aria-modal="true"]',
    ),
  ].some((d) => isOutOfLikes(d.innerText));

/**
 * Tinder's First Impressions box (message before matching): a text field in
 * a popup on the swipe page. YOVLO fills it; sending stays the user's tap.
 */
export const fillImpression = (doc: Document, text: string) => {
  const field = [
    ...doc.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>(
      '[role="dialog"] textarea, [aria-modal="true"] textarea, [role="dialog"] input[type="text"]',
    ),
  ].find((f) => !f.disabled && f.offsetParent !== null);
  if (!field) return false;
  const proto = Object.getPrototypeOf(field) as object;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(field, text);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.focus();
  return true;
};

/** A free account's likes come back after about 12 hours. */
export const LIKES_BACK_AFTER = 12 * 60 * 60_000;

const KEY_CODES: Record<string, number> = {
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  " ": 32,
};

/** Tinder listens on body (2026-11 recon): events sent to document never reach it. */
const press = (doc: Document, key: string) => {
  const keyCode = KEY_CODES[key] ?? 0;
  for (const type of ["keydown", "keyup"] as const) {
    doc.body.dispatchEvent(
      new KeyboardEvent(type, {
        key,
        code: key === " " ? "Space" : key,
        keyCode,
        which: keyCode,
        bubbles: true,
        cancelable: true,
      }),
    );
  }
};

/** Tinder's own shortcuts: ↑ opens the top card's full profile, ↓ closes it. */
export const openCard = (doc: Document) => press(doc, "ArrowUp");
export const closeCard = (doc: Document) => press(doc, "ArrowDown");
/** Space shows the card's next photo, like a person flicking through. */
export const nextPhoto = (doc: Document) => press(doc, " ");

/**
 * Super Likes left, from the count Tinder prints under its SUPER LIKE
 * button (2026-11 recon). Unknown = null: never spend one blind, since an
 * empty count opens Tinder's paid upsell instead.
 */
export const superLikesLeft = (doc: Document): number | null =>
  superLikesIn(doc.querySelector("main")?.innerText ?? "");

/** The count on the line under the label, Western or Arabic-Indic digits. */
export const superLikesIn = (text: string): number | null => {
  const lines = text.split("\n");
  const at = lines.findIndex((l) => isLabel(LABELS.superLike, l));
  const count = (at < 0 ? "" : (lines[at + 1] ?? ""))
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  return /^\d+$/.test(count) ? Number(count) : null;
};

/** Clicks Tinder's own Super Like button; false when it isn't there. */
export const superLike = (doc: Document): boolean => {
  const button = [...doc.querySelectorAll("main button")].find((b) =>
    startsWithLabel(
      LABELS.superLike,
      b.getAttribute("aria-label") ?? b.textContent ?? "",
    ),
  );
  if (!(button instanceof HTMLElement)) return false;
  button.click();
  return true;
};

/** Uses the platform's own keyboard shortcut (← Nope, → Like). */
export const dispatchSwipe = (
  doc: Document,
  direction: SwipeDirection,
): void => {
  press(doc, direction === "like" ? "ArrowRight" : "ArrowLeft");
};

/** Composer text, or null when no composer is on screen. */
export const composerValue = (doc: Document) =>
  findComposer(doc)?.value ?? null;

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Polls `test` every 100 ms for up to `ms`; true once it passes. */
export const waitFor = async (test: () => boolean, ms: number) => {
  for (let t = 0; t < ms; t += 100) {
    if (test()) return true;
    await wait(100);
  }
  return test();
};

/** sent: it shows in the thread. notSent: Tinder kept the text (never
 * submitted). unsure: submitted, not seen yet — never retyped blindly.
 * held: `mayClick` said no at the last moment; the text was taken back. */
export type SendResult = "sent" | "noComposer" | "notSent" | "unsure" | "held";

/**
 * Types text into tinder's composer (React-safe) and presses Send. Tinder
 * keeps Send disabled until React re-renders with the text, so wait for it
 * to enable before clicking (clicking at once silently did nothing). Only
 * the message showing in the thread counts as sent.
 * `mayClick` is asked right before the click (autopilot: tab still visible),
 * after `lastCheck`, a fresh read of what allows the send: nothing else is
 * awaited between that read and the click. A read that fails is a no.
 * `onClick` runs just before the click (autopilot: Cancel goes away).
 * Only called by sendTick (panel Send or autopilot).
 */
export const sendIntoComposer = async (
  doc: Document,
  text: string,
  mayClick: () => boolean = () => true,
  onClick?: () => void,
  lastCheck?: () => Promise<boolean>,
): Promise<SendResult> => {
  const composer = findComposer(doc);
  if (!composer) return "noComposer";

  // React tracks the value: go through the native setter, with the composer as `this`.
  Reflect.set(window.HTMLTextAreaElement.prototype, "value", text, composer);
  composer.dispatchEvent(new Event("input", { bubbles: true }));

  const button = composer
    .closest("form")
    ?.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!button) return "notSent";
  // Stop waiting as soon as mayClick says no: that text is taken back.
  await waitFor(() => !button.disabled || !mayClick(), 2000);
  const isAllowed = lastCheck ? await lastCheck().catch(() => false) : true;
  if (!isAllowed || !mayClick()) {
    // Take the text back, so the composer is empty for the next try —
    // unless the user edited it meanwhile: their words stay.
    if (composer.value === text) {
      Reflect.set(window.HTMLTextAreaElement.prototype, "value", "", composer);
      composer.dispatchEvent(new Event("input", { bubbles: true }));
    }
    return "held";
  }
  if (button.disabled) return "notSent";
  onClick?.();
  button.click();

  const landed = await waitFor(
    () =>
      extractThread(doc)
        .slice(-3)
        .some((m) => m.role === "me" && m.content === text),
    4000,
  );
  if (landed) return "sent";
  return composer.value === text ? "notSent" : "unsure";
};

/**
 * Name and age at the top of a swipe card. Status lines come first
 * ("Recently Active", "Lives in …"), so find the name line by its age:
 * "Sara 26" / "Sara26", or "Sara" followed by a "26" line.
 */
export const cardIdentity = (text: string): { name?: string; age?: number } => {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 6);
  for (const [i, line] of lines.entries()) {
    const own = /^(\p{L}[\p{L} .'-]{0,30}?)\s?(\d{2})$/u.exec(line);
    const next = /^\d{2}$/.test(lines[i + 1] ?? "") ? lines[i + 1] : undefined;
    const name = own?.[1] ?? (next && /^\p{L}/u.test(line) ? line : undefined);
    const age = Number(own?.[2] ?? next);
    if (name && age >= 18 && age <= 99) return { name: name.trim(), age };
  }
  return {};
};

export interface ListEntry {
  matchId: string;
  name: string;
  /** Last message as tinder's list shows it (chats only; new matches have none). */
  preview?: { role: "me" | "them"; content: string };
  /** Profile photo URL (the list renders it as a CSS background). */
  photo?: string;
}

/**
 * Every match + chat tinder's sidebar lists (recon 2026-11): new matches
 * are links labelled "Name. Start chat.", chats are labelled "Name" and
 * carry a preview line ending in "Name’s / Your last message was: …".
 */
export const readMatchList = (doc: Document): ListEntry[] =>
  [...doc.querySelectorAll<HTMLAnchorElement>('a[href^="/app/messages/"]')]
    .map((link) => {
      const matchId = tinderMatchId(link.href);
      const label = link.getAttribute("aria-label")?.trim() ?? "";
      const name = label.replace(/\. Start chat\.$/, "");
      const host = link.querySelector('[id^="link-description-"]');
      const photo =
        link
          .querySelector<HTMLElement>('[style*="background-image"]')
          ?.style.backgroundImage.match(/url\("?(https:[^")]+)/)?.[1] ??
        undefined;
      if (!matchId || !name || !host) return { matchId, name, photo };

      const text = [...host.childNodes]
        .filter(
          (n) =>
            !(n instanceof HTMLElement && n.dataset.yovloBadge !== undefined),
        )
        .map((n) => n.textContent ?? "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      const mine = text.lastIndexOf("Your last message was:");
      const theirs = text.lastIndexOf(`${name}’s last message was:`);
      const cut = Math.max(mine, theirs);
      // The description block starts with the name itself.
      const line = (cut > 0 ? text.slice(0, cut) : text).trim();
      const content = line.startsWith(name)
        ? line.slice(name.length).trim()
        : line;

      return {
        matchId,
        name,
        photo,
        preview: content
          ? {
              role: mine > theirs ? ("me" as const) : ("them" as const),
              content,
            }
          : undefined,
      };
    })
    .filter((e) => e.matchId && e.name);

/** What the opened card's markup says beyond its text. */
export interface CardSignals {
  /** Tinder's blue "Verified!" badge (photo verified). */
  verified: boolean;
  /** Photos on the card; 0 = couldn't tell. */
  photos: number;
}

/** Reads the opened card's badge and photo count (recon 2026-11). */
export const readCardSignals = (doc: Document): CardSignals => {
  const main = doc.querySelector("main");
  return {
    verified: Boolean(
      main?.querySelector('[aria-label^="Verified"], [title^="Verified"]'),
    ),
    // "Photo 1…N" buttons; "Profile Photo 1" is the avatar, not counted.
    photos: main?.querySelectorAll('[aria-label^="Photo "]').length ?? 0,
  };
};
