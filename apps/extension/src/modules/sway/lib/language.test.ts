import { describe, expect, it, vi } from "vitest";

import { isSlop, unaskedOffApp, voiceSystem } from "./ai";
import { toLocale } from "./i18n";

// i18n.ts needs only RtlLocales from the (JSX) i18n package.
vi.mock("@workspace/i18n", () => ({ RtlLocales: new Set(["ar"]) }));
import {
  detectDialect,
  detectLanguage,
  isSpanish,
  wrongLanguage,
} from "./language";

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
    expect(isSlop("كلميني على ديسكورد")).toBe(true);
  });

  it("lets normal texting through", () => {
    expect(isSlop("هههه زين، وش الخطة للويكند؟")).toBe(false);
    expect(isSlop("يا حلو هالجو اليوم")).toBe(false);
    expect(isSlop("هلا يا وسيم، كيف يومك؟")).toBe(false);
  });
});

describe("Spanish chats", () => {
  it("are detected from Spanish marks or everyday words", () => {
    expect(isSpanish("¿qué tal tu finde?")).toBe(true);
    expect(isSpanish("hola, muy bien y tú")).toBe(true);
    expect(isSpanish("jajaja vale, mañana")).toBe(true);
    expect(isSpanish("hey, how was your weekend?")).toBe(false);
    expect(isSpanish("I love tacos")).toBe(false);
    // Short greetings alone.
    expect(isSpanish("hola")).toBe(true);
    expect(isSpanish("Gracias!")).toBe(true);
    expect(isSpanish("hola everyone, how are you")).toBe(false);
    expect(isSpanish("hola 😊")).toBe(true);
    expect(isSpanish("hola, Ana")).toBe(true);
    expect(isSpanish("me encanta, cuándo?")).toBe(true);
    expect(isSpanish("perfecto")).toBe(true);
    expect(isSpanish("hasta luego")).toBe(true);
    expect(detectLanguage(["No worries"]).lang).toBe("en");
    expect(detectLanguage(["Tell me more"]).lang).toBe("en");
    expect(detectLanguage(["Café Roma at 7?"]).lang).toBe("en");
    expect(detectLanguage(["Me apetece salir"], [], "es").lang).toBe("es");
    expect(detectLanguage(["¿Trabajas en B2B?"]).lang).toBe("es");
  });

  it("drafts follow the match's Spanish, else the app language", () => {
    expect(detectLanguage(["hola! cómo estás?"]).lang).toBe("es");
    expect(detectLanguage(["hey there, how are you?"]).lang).toBe("en");
    expect(detectLanguage([], [], "es").lang).toBe("es");
  });
});

describe("Spanish drafts", () => {
  it("reject a clearly English draft for a Spanish chat", () => {
    const es = { lang: "es" } as const;
    expect(wrongLanguage("how was your weekend?", es)).toBe(true);
    expect(wrongLanguage("qué tal tu finde?", es)).toBe(false);
    expect(wrongLanguage("jaja vale", es)).toBe(false);
    expect(wrongLanguage("sounds good, see you soon", es)).toBe(true);
    expect(wrongLanguage("I miss u", es)).toBe(true);
    expect(wrongLanguage("¿nos vemos mañana?", { lang: "en" })).toBe(true);
    expect(wrongLanguage("see you tomorrow?", { lang: "en" })).toBe(false);
    expect(wrongLanguage("nos vemos pronto", es)).toBe(false);
    expect(wrongLanguage("me encanta, cuándo?", es)).toBe(false);
  });

  it("tell the model to write only in Spanish, informally", async () => {
    const prompt = await voiceSystem("", { lang: "es" });
    expect(prompt).toContain("This chat is in Spanish. Write ONLY in Spanish");
    expect(prompt).toContain("tú (never usted)");
    expect(await voiceSystem("", { lang: "en" })).not.toContain(
      "Write ONLY in Spanish",
    );
  });
});

describe("off-Tinder asks", () => {
  it("are dropped unless the user chose that way, in English or Spanish", () => {
    expect(unaskedOffApp("¿me pasas tu número?", null)).toBe(true);
    expect(unaskedOffApp("¿me pasas tu número?", "number")).toBe(false);
    expect(unaskedOffApp("what's your number?", null)).toBe(true);
    expect(unaskedOffApp("pásame tu insta", "number")).toBe(true);
    expect(unaskedOffApp("llámame luego", null)).toBe(true);
    expect(unaskedOffApp("escríbeme por aquí cuando llegues", null)).toBe(
      false,
    );
    expect(unaskedOffApp("qué tal tu finde?", null)).toBe(false);
  });

  it("catch offers of the user's own contact, not 'number one'", () => {
    expect(unaskedOffApp("¿Te paso mi insta?", null)).toBe(true);
    expect(unaskedOffApp("te paso mi número", null)).toBe(true);
    expect(unaskedOffApp("here's my snap", null)).toBe(true);
    expect(unaskedOffApp("What's your number one favorite movie?", null)).toBe(
      false,
    );
  });
});

describe("Spanish evidence", () => {
  it("shared spellings alone are not Spanish", () => {
    expect(isSpanish("Meet me in LA")).toBe(false);
    expect(detectLanguage(["Meet me in LA"], [], "en")).toEqual({ lang: "en" });
    expect(wrongLanguage("Meet me in LA", { lang: "en" })).toBe(false);
  });

  it("short English replies stay English in a Spanish panel", () => {
    expect(detectLanguage(["No worries"], [], "es")).toEqual({ lang: "en" });
  });

  it("an ñ in an English place name is not Spanish", () => {
    const text = "I grew up in La Cañada, how about you?";
    expect(detectLanguage([text], [], "es")).toEqual({ lang: "en" });
    expect(wrongLanguage(text, { lang: "en" })).toBe(false);
    expect(detectLanguage(["nos vemos mañana"], [], "en")).toEqual({
      lang: "es",
    });
  });

  it("other messaging apps are off Tinder", () => {
    expect(unaskedOffApp("¿seguimos por Telegram?", null)).toBe(true);
  });

  it("any invite to another app is off Tinder; everyday words are not", () => {
    for (const text of [
      "¿Seguimos por Instagram?",
      "follow me on insta",
      "agrégame en snap",
      "add me on Signal",
      "hablamos por wsp",
      "mejor por Telegram",
    ])
      expect({ text, hit: unaskedOffApp(text, null) }).toEqual({
        text,
        hit: true,
      });
    for (const text of [
      "sorry, bad signal on the train",
      "oh snap, that's wild",
      "the line at the cafe was huge",
    ])
      expect({ text, hit: unaskedOffApp(text, null) }).toEqual({
        text,
        hit: false,
      });
    expect(unaskedOffApp("¿Seguimos por Instagram?", "instagram")).toBe(false);
  });

  it("short Spanish replies count as Spanish in an English panel", () => {
    for (const text of ["De acuerdo", "Dale", "Sale, nos vemos"])
      expect({ text, ...detectLanguage([text], [], "en") }).toEqual({
        text,
        lang: "es",
      });
  });

  it("a Spanish chat needs a Spanish draft, not just no English words", () => {
    const es = { lang: "es" } as const;
    expect(wrongLanguage("Let's grab coffee tomorrow", es)).toBe(true);
    expect(wrongLanguage("¿Tomamos un café mañana?", es)).toBe(false);
    expect(wrongLanguage("Suena bien, ¿qué día te va mejor?", es)).toBe(false);
    expect(wrongLanguage("Me encanta esa idea jaja", es)).toBe(false);
  });

  it("mixed drafts, articles and phone asks", () => {
    expect(wrongLanguage("Hola, how was your weekend?", { lang: "es" })).toBe(
      true,
    );
    expect(detectLanguage(["Meet at El Paso?"], [], "en")).toEqual({
      lang: "en",
    });
    expect(unaskedOffApp("¿Me pasas el número?", null)).toBe(true);
    expect(unaskedOffApp("el número de personas", null)).toBe(false);
    expect(unaskedOffApp("¿Me pasas tu correo?", null)).toBe(true);
    expect(unaskedOffApp("what's your email?", null)).toBe(true);
    expect(unaskedOffApp("My friends call me Alex", null)).toBe(false);
    expect(unaskedOffApp("call me later?", null)).toBe(true);
  });

  it("Spanish drafts: English-led is wrong, unknown words are fine", () => {
    const es = { lang: "es" } as const;
    expect(wrongLanguage("¿How was your weekend?", es)).toBe(true);
    expect(wrongLanguage("Me apetece salir", es)).toBe(false);
    expect(isSlop("Te ves preciosa")).toBe(true);
    expect(isSlop("Qué guapa eres")).toBe(true);
    expect(isSlop("¿Qué tal tu finde?")).toBe(false);
    expect(isSlop("Qué buena idea, ¿y el sábado?")).toBe(false);
  });

  it("exchange asks, Spanish media claims, unscored replies", () => {
    expect(unaskedOffApp("¿Intercambiamos números?", null)).toBe(true);
    expect(unaskedOffApp("want to swap numbers?", null)).toBe(true);
    expect(isSlop("Vi tu foto de la playa, ¿dónde fue?")).toBe(true);
    expect(isSlop("¿Dónde fue tu último viaje?")).toBe(false);
    expect(wrongLanguage("Happy birthday!", { lang: "es" })).toBe(true);
    expect(detectLanguage(["Me apetece salir"], [], "en")).toEqual({
      lang: "es",
    });
  });

  it("call proposals; English leads over ¿; short English replies", () => {
    expect(unaskedOffApp("¿Hablamos por teléfono mañana?", null)).toBe(true);
    expect(unaskedOffApp("¿hacemos una videollamada?", null)).toBe(true);
    expect(unaskedOffApp("quick video call later?", null)).toBe(true);
    expect(detectLanguage(["¿How was your weekend?"], [], "es")).toEqual({
      lang: "en",
    });
    expect(detectLanguage(["Perfect!"], [], "es")).toEqual({ lang: "en" });
    expect(wrongLanguage("Perfect!", { lang: "es" })).toBe(true);
    expect(detectLanguage(["¿Qué tal?"], [], "en")).toEqual({ lang: "es" });
  });

  it("refusals stay; English with a Spanish panel stays English", () => {
    expect(
      unaskedOffApp("No uso Instagram, mejor seguimos hablando aquí", null),
    ).toBe(false);
    expect(
      unaskedOffApp("not big on insta, let's keep chatting here", null),
    ).toBe(false);
    expect(unaskedOffApp("¿Seguimos por Instagram?", null)).toBe(true);
    expect(detectLanguage(["Tell me more"], [], "es")).toEqual({ lang: "en" });
  });

  it("staying here doesn't excuse a number ask; devices aren't asks", () => {
    expect(
      unaskedOffApp(
        "Sigamos hablando aquí por ahora. ¿Me pasas tu número para mañana?",
        null,
      ),
    ).toBe(true);
    expect(unaskedOffApp("Did you find your phone?", null)).toBe(false);
    expect(unaskedOffApp("se me murió el teléfono jaja", null)).toBe(false);
    expect(unaskedOffApp("¿me pasas tu teléfono?", null)).toBe(true);
    expect(wrongLanguage("No me digas", { lang: "es" })).toBe(false);
    expect(detectLanguage(["No me digas"], [], "es")).toEqual({ lang: "es" });
  });

  it("refusals only excuse the refused app; mentions of calls aren't asks", () => {
    expect(
      unaskedOffApp(
        "Sigamos hablando aquí por ahora. Mañana seguimos por Telegram",
        null,
      ),
    ).toBe(true);
    expect(
      unaskedOffApp("Perdón, estaba en una llamada. ¿Qué tal tu día?", null),
    ).toBe(false);
    expect(unaskedOffApp("sorry, was on a phone call all day", null)).toBe(
      false,
    );
    expect(unaskedOffApp("¿hacemos una videollamada?", null)).toBe(true);
  });

  it("the latest clear message decides when a match switches", () => {
    expect(
      detectLanguage(
        ["hola, ¿qué tal?", "muy bien, ¿y tú?", "How was your weekend?"],
        [],
        "es",
      ),
    ).toEqual({ lang: "en" });
  });

  it("número de teléfono is a number ask; a lone OK keeps the language", () => {
    expect(unaskedOffApp("¿Me pasas tu número de teléfono?", null)).toBe(true);
    expect(unaskedOffApp("el número de personas", null)).toBe(false);
    expect(
      detectLanguage(
        ["hola, ¿qué tal?", "nos vemos el sábado", "OK"],
        [],
        "en",
      ),
    ).toEqual({ lang: "es" });
  });

  it("clear Spanish beats a digit token", () => {
    expect(
      detectLanguage(["Nos vemos en el B2B este finde"], [], "en"),
    ).toEqual({ lang: "es" });
  });
});

describe("app locale", () => {
  it("maps i18n languages to the three panel languages", () => {
    expect(toLocale("es")).toBe("es");
    expect(toLocale("es-MX")).toBe("es");
    expect(toLocale("ar")).toBe("ar");
    expect(toLocale("fr")).toBe("en");
  });
});
