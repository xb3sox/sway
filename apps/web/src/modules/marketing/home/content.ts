/**
 * Home page content map. Images are real panel captures with fictional demo
 * data, copied from `apps/extension/store-assets/` (re-copy after a re-render).
 */
export const faqQuestions = [
  "isYovloADatingApp",
  "willItMessageForMe",
  "whereDoesDataGo",
  "whichAi",
  "doesItWorkInArabic",
  "isItAllowedOnTinder",
] as const;

/** The AI answer names YOVLO Cloud only while Plus can be bought. */
export const getFaqAnswer = (
  key: (typeof faqQuestions)[number],
  isPlusOnSale: boolean,
) =>
  key === "whichAi" && !isPlusOnSale
    ? (`faq.question.${key}.answerFree` as const)
    : (`faq.question.${key}.answer` as const);

export const panelCapture = { width: 760, height: 1520 } as const;

export const heroImage = (locale: string) =>
  ({
    src:
      locale === "ar"
        ? "/images/panel/hero-ar.png"
        : "/images/panel/hero-en.png",
    width: 1280,
    height: 800,
  }) as const;

/** Shown in the hero browser frame: the site YOVLO works beside. */
export const tinderHost = "tinder.com";

export const heroFacts = ["local", "ai", "languages"] as const;

/** The bare Today capture, shown beside the hero copy. */
export const heroPanel = (locale: string) =>
  ({
    src:
      locale === "ar"
        ? "/images/panel/today-ar.png"
        : "/images/panel/today-en.png",
    ...panelCapture,
  }) as const;

export const steps = [
  { key: "open", image: "/images/panel/today-en.png" },
  { key: "sort", image: "/images/panel/chats-en.png" },
  // The three drafts and the Send button sit in the middle of the capture.
  { key: "send", image: "/images/panel/chat-en.png" },
] as const;

export const aiOptions = ["browser", "ollama", "lmstudio", "key"] as const;
export const staysItems = ["chats", "style", "keys", "places"] as const;
export const leavesItems = ["draft", "sync", "stats"] as const;
export const guards = ["copilot", "cancel", "pause"] as const;

/** The animated feature demos: the same sample chat the captures show. */
export const demoMatch = "Lina";
export const demoDrafts = ["draft1", "draft2", "draft3"] as const;

export interface HeroScene {
  src: string;
  alt: "hero.panel" | "steps.step.sort.alt" | "steps.step.send.alt";
  page: "profile" | "list" | "chat";
}

/**
 * What the hero plays: the panel following the page from a profile to the
 * match list to one chat. Arabic has one capture so far, so it stays still.
 */
export const heroScenes = (locale: string): readonly HeroScene[] =>
  locale === "ar"
    ? [{ src: heroPanel(locale).src, alt: "hero.panel", page: "profile" }]
    : [
        { src: heroPanel(locale).src, alt: "hero.panel", page: "profile" },
        {
          src: "/images/panel/chats-en.png",
          alt: "steps.step.sort.alt",
          page: "list",
        },
        {
          src: "/images/panel/chat-en.png",
          alt: "steps.step.send.alt",
          page: "chat",
        },
      ];

/**
 * Editorial photographs are generated illustrations of adults, not users or
 * customers. They set a mood; they never stand in for a testimonial.
 */
export const heroPhoto = {
  src: "/images/editorial/cafe.jpg",
  width: 1536,
  height: 1024,
} as const;

export const datePlanPoints = ["when", "where", "invite"] as const;

export const datePlanPhoto = {
  src: "/images/editorial/table.jpg",
  width: 1000,
  height: 1250,
} as const;
