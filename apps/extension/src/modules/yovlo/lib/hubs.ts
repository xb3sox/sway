/**
 * Tinder Explore hubs (recon 2026-11): a card stack of people who opted
 * into a theme. YOVLO suggests the hubs that match the user's goal and
 * type; auto-swipe works inside them like on the main stack.
 */

import type { Preferences } from "./prefs";
import type { Settings } from "./storage";

/** Hub names as Tinder shows them, each with the words that point to it. */
const HUBS: Array<[name: string, words: RegExp]> = [
  ["Travel", /travel|backpack|road trip|سفر/i],
  ["Coffee Date", /coffee|cafe|قهوة/i],
  ["Foodies", /food|cook|baking|brunch|sushi|أكل|طبخ/i],
  ["Music Lovers", /music|concert|festival|singing|guitar|موسيقى/i],
  [
    "Sporty",
    /gym|athlete|sport|running|football|soccer|tennis|padel|workout|رياضة/i,
  ],
  ["Nature Lovers", /hiking|nature|camping|outdoors|beach|desert|طبيعة/i],
  ["Gamers", /gam(er|ing)|video games|playstation|xbox|ألعاب/i],
  ["Binge Watchers", /movies|netflix|series|tv shows|anime|أفلام|مسلسلات/i],
  ["Creatives", /\bart\b|photograph|design|writing|painting|فن|تصوير/i],
  ["Thrill Seekers", /adventure|skydiving|diving|surf|climbing|مغامر/i],
  ["Self Care", /yoga|meditation|self care|\bspa\b|wellness|تأمل/i],
];

/** Goal hubs first: the reason the user is here. */
const GOAL_HUB: Record<Settings["intent"], string[]> = {
  serious: ["Long-term partner", "Date Night"],
  casual: ["Short-term fun"],
  open: ["Date Night"],
};

/**
 * Up to `max` hubs for this user: the goal's hub, "Wants Kids" when they
 * picked it, then the themes their interests and liked traits point to.
 */
export const suggestHubs = (
  intent: Settings["intent"],
  prefs: Pick<Preferences, "kids">,
  words: string[],
  max = 4,
) => {
  const text = words.join(" · ");
  const themed = HUBS.map(([name, re]): [string, number] => [
    name,
    words.filter((w) => re.test(w)).length,
  ])
    .filter(([, hits]) => hits > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([name]) => name);
  return [
    ...new Set([
      ...GOAL_HUB[intent].slice(0, 1),
      ...(prefs.kids === "wants" ? ["Wants Kids"] : []),
      ...themed,
      ...(text ? [] : GOAL_HUB[intent].slice(1)),
    ]),
  ].slice(0, max);
};

/** Every Explore category YOVLO knows, goal ones first (the Settings list). */
export const ALL_HUBS = [
  ...new Set([
    ...Object.values(GOAL_HUB).flat(),
    "Wants Kids",
    ...HUBS.map(([name]) => name),
  ]),
];

/** A hub's card stack (not the Explore grid itself). */
export const isHubPage = (url: string) =>
  /^\/app\/explore\/[^/]+/.test(new URL(url).pathname);

export const isExplorePage = (url: string) =>
  new URL(url).pathname === "/app/explore";

/** The hub's name on its page: the line after "Back to Explore". */
export const hubNameOf = (text: string) => {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const i = lines.indexOf("Back to Explore");
  return i < 0 ? "" : (lines[i + 1] ?? "");
};

/** The hub's button on the Explore grid: aria-label "<Name> - <badge>". */
export const findHubButton = (doc: Document, name: string) =>
  [...doc.querySelectorAll("button[aria-label]")].find((b) => {
    const label = b.getAttribute("aria-label") ?? "";
    return label === name || label.startsWith(`${name} - `);
  });
