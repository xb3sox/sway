import { describe, expect, it } from "vitest";

import { isSlop } from "./ai";
import { detectDialect, detectLanguage, wrongLanguage } from "./language";

describe("detectDialect", () => {
  it("names the dialect from its own words", () => {
    expect(detectDialect("هلا والله، وش تسوي الحين؟")).toBe("gulf");
    expect(detectDialect("ازيك؟ عامل ايه النهاردة")).toBe("egyptian");
    expect(detectDialect("كيفك؟ شو عم تعمل هلق")).toBe("levantine");
    expect(detectDialect("شكو ماكو؟ شنو تسوي هسه")).toBe("iraqi");
    expect(detectDialect("واش نتا مزيان؟ بزاف خدمة دابا")).toBe("maghrebi");
  });

  it("falls back to msa for formal or unknown text", () => {
    expect(detectDialect("مرحبا، كيف حالك اليوم؟")).toBe("msa");
  });

  it("reads a word with a glued و", () => {
    expect(detectDialect("وكيفك اليوم")).toBe("levantine");
  });
});

describe("detectLanguage", () => {
  it("follows their words, not the app's language", () => {
    expect(detectLanguage(["كيفك؟ شو الأخبار"], [], "en")).toEqual({
      lang: "ar",
      dialect: "levantine",
    });
    expect(detectLanguage(["hey how was your day"], [], "ar")).toEqual({
      lang: "en",
    });
  });

  it("uses the user's messages when they haven't written", () => {
    expect(detectLanguage([], ["هلا، شلونك؟"]).lang).toBe("ar");
  });

  it("uses the fallback for an empty chat", () => {
    expect(detectLanguage([], [], "ar")).toEqual({ lang: "ar" });
  });

  it("spots Arabizi", () => {
    expect(detectLanguage(["habibi kifak, 3amel eh?"])).toEqual({
      lang: "en",
      arabizi: true,
    });
  });
});

describe("wrongLanguage", () => {
  it("flags an English draft in an Arabic chat", () => {
    expect(wrongLanguage("sounds fun, when?", { lang: "ar" })).toBe(true);
    expect(wrongLanguage("حلو، متى؟", { lang: "ar" })).toBe(false);
  });

  it("flags Arabic in an English chat unless they use Arabizi", () => {
    expect(wrongLanguage("حلو، متى؟", { lang: "en" })).toBe(true);
    expect(wrongLanguage("حلو، متى؟", { lang: "en", arabizi: true })).toBe(
      false,
    );
  });

  it("ignores an empty draft", () => {
    expect(wrongLanguage("  ", { lang: "ar" })).toBe(false);
  });
});

describe("isSlop (Arabic)", () => {
  it("catches formal and AI phrasing", () => {
    expect(isSlop("يسعدني التعرف عليك")).toBe(true);
    expect(isSlop("بكل تأكيد، فكرة حلوة")).toBe(true);
  });

  it("catches comments on looks and off-app moves", () => {
    expect(isSlop("عيونك حلوة")).toBe(true);
    expect(isSlop("ارسلي رقمك")).toBe(true);
  });

  it("catches looks comments to a man too", () => {
    expect(isSlop("انت وسيم")).toBe(true);
    expect(isSlop("كلمني على الواتس")).toBe(true);
    expect(isSlop("كلميني ع سناب")).toBe(true);
  });

  it("lets normal texting through", () => {
    expect(isSlop("هههه زين، وش الخطة للويكند؟")).toBe(false);
    expect(isSlop("يا حلو هالجو اليوم")).toBe(false);
    expect(isSlop("هلا يا وسيم، كيف يومك؟")).toBe(false);
    expect(isSlop("كلميني على راحتك")).toBe(false);
    expect(isSlop("كلمني على راحتك")).toBe(false);
  });
});
