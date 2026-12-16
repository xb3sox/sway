/**
 * Home page content map. Images are real panel captures with fictional demo
 * data, copied from `apps/extension/store-assets/` (re-copy after a re-render).
 */
export const features = [
  { key: "chats", image: "/images/panel/chats-en.png" },
  { key: "drafts", image: "/images/panel/chat-en.png" },
  { key: "modes", image: "/images/panel/today-en.png" },
  { key: "private", image: "/images/panel/today-ar.png" },
] as const;

export const faqQuestions = [
  "isYovloADatingApp",
  "willItMessageForMe",
  "whereDoesDataGo",
  "whichAi",
  "doesItWorkInArabic",
  "isItAllowedOnTinder",
] as const;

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
