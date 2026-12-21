/**
 * Which language a chat is in, and for Arabic which dialect: from the
 * match's own words, never from the app's language. Lexicon scoring:
 * free, instant, offline, and good enough to steer the model.
 */

export type Dialect =
  | "gulf"
  | "egyptian"
  | "levantine"
  | "iraqi"
  | "maghrebi"
  | "msa";

export interface ChatLanguage {
  lang: "ar" | "en" | "es";
  /** Arabic only. */
  dialect?: Dialect;
  /** Arabic written in Latin letters ("kifak", "3amel eh"). */
  arabizi?: boolean;
}

const ARABIC_LETTER = /[؀-ۿ]/g;
const LATIN_LETTER = /[a-z]/gi;

/** Share of letters that are Arabic (0 when there are no letters). */
export const arabicShare = (text: string) => {
  const ar = text.match(ARABIC_LETTER)?.length ?? 0;
  const la = text.match(LATIN_LETTER)?.length ?? 0;
  return ar + la ? ar / (ar + la) : 0;
};

/** Words only one dialect (mostly) uses. Spelling variants included. */
const LEXICON: Record<Exclude<Dialect, "msa">, string[]> = {
  gulf: [
    "شلونك",
    "شلونچ",
    "شخبارك",
    "وش",
    "ويش",
    "وشو",
    "ابي",
    "أبي",
    "ابغى",
    "أبغى",
    "ودي",
    "وايد",
    "حيل",
    "مب",
    "الحين",
    "توني",
    "شفيك",
    "عساك",
    "ترا",
    "تراني",
    "سالفة",
    "سوالف",
    "يالغلا",
    "زين",
    "هلا",
    "عاد",
    "يبه",
    "شلون",
  ],
  egyptian: [
    "ازيك",
    "إزيك",
    "ازيكو",
    "ايه",
    "إيه",
    "كده",
    "كدا",
    "دلوقتي",
    "اوي",
    "أوي",
    "خالص",
    "بتاع",
    "عايز",
    "عايزة",
    "عاوز",
    "ده",
    "دي",
    "ازاي",
    "إزاي",
    "لسه",
    "مفيش",
    "بقى",
    "جامد",
    "النهاردة",
    "النهارده",
    "بكرة",
    "طب",
  ],
  levantine: [
    "كيفك",
    "شو",
    "هلق",
    "هلأ",
    "منيح",
    "منيحة",
    "كتير",
    "هيك",
    "بدي",
    "بدك",
    "ليش",
    "شي",
    "عنجد",
    "مبارح",
    "هون",
    "هنيك",
    "كمان",
    "يعطيك",
    "تقبرني",
  ],
  iraqi: [
    "شكو",
    "ماكو",
    "اكو",
    "هواية",
    "شنو",
    "اريد",
    "أريد",
    "هسه",
    "هسة",
    "چا",
    "گلبي",
    "اشلون",
    "عيوني",
    "باچر",
    "ديروح",
  ],
  maghrebi: [
    "واش",
    "بزاف",
    "كيداير",
    "كيدايرة",
    "دابا",
    "مزيان",
    "برشا",
    "علاش",
    "كيفاش",
    "بغيت",
    "ديال",
    "شحال",
    "لاباس",
    "صافي",
    "نتا",
    "نتي",
    "واخا",
  ],
};

/** Common Arabizi words: Arabic typed in Latin letters. */
const ARABIZI =
  /\b(habibi|habibti|yalla|inshallah|wallah|walla|shlonk|shlonek|kifak|kifik|ezayak|ezayek|3amel|3amla|7abibi|ya3ni|yani|mashallah|khalas|tayeb|shu|leish)\b|\b\w*[a-z][2357][a-z]\w*\b/i;

const tokens = (text: string) =>
  text
    .replace(/[^؀-ۿ\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

/** "وشو" → also "شو": a leading "and"/"so" is often glued to the word. */
const variants = (word: string) =>
  /^[وف].{2,}/.test(word) ? [word, word.slice(1)] : [word];

/** Best-scoring dialect for Arabic text; formal/unknown → "msa". */
export const detectDialect = (text: string): Dialect => {
  const words = tokens(text);
  let best: Dialect = "msa";
  let top = 0;
  for (const [dialect, lexicon] of Object.entries(LEXICON) as Array<
    [Exclude<Dialect, "msa">, string[]]
  >) {
    const score = words.filter((w) =>
      variants(w).some((v) => lexicon.includes(v)),
    ).length;
    if (score > top) {
      best = dialect;
      top = score;
    }
  }
  return best;
};

/** Spanish-only punctuation and letters. */
const SPANISH_MARK = /[¿¡]/;
/** Accented vowels and ñ: Spanish-backed, but place names ("La Cañada") have them too. */
const ACCENT = /[áéíóúñ]/i;

/** Everyday Spanish words (articles, pronouns, texting words). */
const SPANISH_WORDS = new Set(
  "hola holaa holaaa mañana año gracias buenas buenos adiós vale qué que cómo como estás está tú tu te mi usted dónde cuándo porque pero muy bien bueno nada mucho gusto ahora después vamos quiero tengo eres soy estoy yo el la los las un una de del en y con por para sí si lo se nos más también encanta jaja jajaja jeje tal finde perfecto hasta luego claro genial pues oye guapa guapo nos vemos acuerdo dale sale venga va es hoy ayer día dia noche algo cuando donde aquí aqui sé sabes creo mejor siempre nunca gusta suena tiempo quieres puedes podemos tomar tomamos verte vernos apetece salir quedar quedamos".split(
    " ",
  ),
);

/** Spanish words spelled like English ones or names ("Meet me in LA"): weak. */
const SHARED_WORDS = new Set(
  "la las el los un una me no a son come solo de en ok okay lol haha xd".split(
    " ",
  ),
);

/** Everyday English words (articles, pronouns, texting words). */
const ENGLISH_WORDS = new Set(
  "i u you your ur the and what how are is am worries ok okay thank awesome nope yep let's lets grab coffee drink drinks dinner tomorrow tonight today weekend happy birthday perfect sounds fun wow omg tell me more i'm im that with for this have was going good see soon sounds yeah yes sure cool nice thanks thx hey hi great love miss really don't dont it's its it to of my we so lol haha".split(
    " ",
  ),
);

const words = (text: string) => text.toLowerCase().match(/[\p{L}']+/gu) ?? [];

/** How many of the text's words belong to each language. */
const score = (text: string) => {
  let es = 0;
  let en = 0;
  let strong = 0;
  for (const word of words(text)) {
    if (SPANISH_WORDS.has(word)) {
      es += 1;
      if (!SHARED_WORDS.has(word)) strong += 1;
    }
    // Shared spellings ("me", "no") are weak both ways.
    if (ENGLISH_WORDS.has(word) && !SHARED_WORDS.has(word)) en += 1;
  }
  // An accent backs up Spanish words; alone ("Café Roma at 7?") it proves nothing.
  if (es > 0 && ACCENT.test(text)) es += 1;
  // Only shared spellings ("LA", "me"): no Spanish evidence at all.
  if (strong === 0) es = 0;
  return { es, en };
};

/** Spanish when it has Spanish-only marks or more Spanish words than English. */
export const isSpanish = (text: string) => {
  const { es, en } = score(text);
  if (SPANISH_MARK.test(text)) return !(en >= 2 && en > es);
  return es >= 1 && es > en;
};

/** English words lead, whatever the punctuation ("¿How was your weekend?"). */
const englishLed = (text: string) => {
  const { es, en } = score(text);
  return en >= 1 && en > es;
};

/** Clearly English: more English words than Spanish, and no Spanish marks. */
export const isEnglish = (text: string) => {
  const { es, en } = score(text);
  // A "¿" alone doesn't make clear English Spanish.
  if (SPANISH_MARK.test(text)) return en >= 2 && en > es;
  return en >= 1 && en > es;
};

/**
 * The chat's language from the match's recent messages (theirs first,
 * then the user's): Arabic when most letters are Arabic.
 */
export const detectLanguage = (
  theirs: string[],
  mine: string[] = [],
  fallback: ChatLanguage["lang"] = "en",
): ChatLanguage => {
  const source = theirs.length ? theirs : mine;
  const recent = source.slice(-10);
  const text = recent.join("\n");
  if (!text.trim()) return { lang: fallback };
  // The latest clear message decides (a match who switches is answered in the
  // new language); older ones only when the latest are ambiguous.
  const found =
    recent
      .slice(-3)
      .reverse()
      .map(classify)
      .find((x) => x !== undefined) ?? classify(text);
  if (found?.lang === "ar") return { lang: "ar", dialect: detectDialect(text) };
  // No evidence either way: the user's own language decides.
  return found ?? { lang: fallback === "ar" ? "en" : fallback };
};

/** One text's language, or undefined when it gives no evidence. */
const classify = (text: string): ChatLanguage | undefined => {
  if (!text.trim()) return undefined;
  if (arabicShare(text) >= 0.5) return { lang: "ar" };
  const { es, en } = score(text);
  // Spanish marks win, even beside an Arabizi-looking token ("B2B"), unless
  // English words clearly lead ("¿How was your weekend?").
  if (SPANISH_MARK.test(text) && !(en >= 2 && en > es)) return { lang: "es" };
  // Clear Spanish words outweigh one digit token ("el B2B este finde").
  if (es >= 2 && es > en) return { lang: "es" };
  if (ARABIZI.test(text)) return { lang: "en", arabizi: true };
  if (isSpanish(text)) return { lang: "es" };
  if (isEnglish(text)) return { lang: "en" };
  return undefined;
};

/** How the dialect is named to the model. */
export const DIALECT_NAME: Record<Dialect, string> = {
  gulf: "Gulf (Saudi/Khaleeji)",
  egyptian: "Egyptian",
  levantine: "Levantine (Syrian/Lebanese/Jordanian/Palestinian)",
  iraqi: "Iraqi",
  maghrebi: "Maghrebi (Moroccan/Algerian/Tunisian)",
  msa: "light, everyday Arabic (not formal MSA)",
};

/** How people really text in each dialect: short, informal, no gendered "you". */
export const DIALECT_EXAMPLES: Record<Dialect, string[]> = {
  gulf: [
    "هههه زين، والحين وش الخطة للويكند؟",
    "والله سالفة حلوة، من وين جات الفكرة؟",
    "توني شفت الرسالة، يوم طويل 😅 وش صار معك اليوم؟",
  ],
  egyptian: [
    "هههه بجد؟ طب وايه الخطة للويكند؟",
    "حلو أوي ده، بدأت الحكاية دي ازاي؟",
    "لسه شايف الرسالة، يوم طويل 😅 اليوم كان عامل ازاي؟",
  ],
  levantine: [
    "هههه عنجد؟ وشو الخطة للويكند؟",
    "حلو كتير هالشي، كيف بلشت فيه؟",
    "هلق شفت المسج، كان يوم طويل 😅 كيف كان يومك؟",
  ],
  iraqi: [
    "هههه صدك؟ وشنو الخطة للويكند؟",
    "حلو هواية هالشي، شلون بديت بي؟",
    "هسه شفت المسج، يوم طويل 😅 شلون كان يومك؟",
  ],
  maghrebi: [
    "هههه بصح؟ وشنو البرنامج ديال الويكند؟",
    "زوين بزاف هادشي، كيفاش بديتي فيه؟",
    "دابا شفت الميساج، نهار طويل 😅 كيف داز نهارك؟",
  ],
  msa: [
    "هههه فعلاً؟ وما الخطة للويكند؟",
    "حلو هذا، كيف بدأت فيه؟",
    "الآن رأيت الرسالة، كان يوماً طويلاً 😅 كيف كان يومك؟",
  ],
};

/** A draft in the wrong language for this chat (small models drift to English). */
export const wrongLanguage = (text: string, target: ChatLanguage) => {
  if (!text.trim()) return false;
  const share = arabicShare(text);
  if (target.lang === "ar") return share < 0.5;
  // A Spanish chat: Arabic, or English words leading (even with a Spanish
  // greeting or "¿"). Unknown words are not evidence ("Me apetece salir").
  if (target.lang === "es") return share > 0.5 || englishLed(text);
  // An English chat: Arabic script or clearly Spanish text is wrong
  // (Arabizi chats keep their Latin-letter Arabic).
  return !target.arabizi && (share > 0.5 || isSpanish(text));
};
