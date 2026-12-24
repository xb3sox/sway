import type { Conversation } from "./storage";

/**
 * Does a text set a meeting: propose one, or say yes to one? Autopilot sends
 * without a human look, so an unclear day or time counts as a yes and waits
 * for the user; a day in a plain story ("I was hiking Saturday") does not.
 * English, Spanish and Arabic (dialects, any gender), checked together: people
 * mix them. Word lists run on `plain` text: no accents, one Arabic spelling.
 */
const plain = (text: string) =>
  text
    .normalize("NFC")
    .replace(PRETERITE, "ayer")
    .normalize("NFKD")
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[’‘`]/g, "'")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ء/g, "")
    .toLowerCase();

/** "jugué", "cené", "salió": past only by the accent `plain` drops. */
const PRETERITE =
  /(?<!\p{L})(?!(?:caf|qu|as|aqu|all|ah|porqu)[éí](?!\p{L}))\p{L}{2,}(?<!r)[éíó](?!\p{L})/giu;

/** Whole words only; \b doesn't know Arabic letters. */
const any = (...parts: string[]) =>
  new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${parts.join("|")})(?![\\p{L}\\p{N}])`,
    "u",
  );

/** Arabic glues "and / in / for / the" to the next word. */
const AR = "(?:[وفبلع]|لل|ها)?(?:ال)?";

const DAY = [
  "(?:mon|tues|wednes|thurs|fri|satur|sun)day",
  "(?:mon|tues?|wed|thurs?|fri)",
  "sat(?! (?:down|in|on|by|there|next|with|and))",
  "(?<!the )sun",
  "tomorrow|tonight|tonite|tmrw?|tmw|2moro",
  "lunes|martes|miercoles|jueves|viernes|sabado|domingo",
  "(?<!(?:la|cada|esta|buena|una) )manana|esta noche|esta tarde",
  `${AR}(?:احد|اثنين|اتنين|ثلاثا?|تلاتا?|اربعا?|خميس|جمعه|سبت)`,
  "(?:[وفبل])?(?:بكره|بكرا|باكر|غدا|غدوه|الليله|هالليله)",
  "b[ou]u?kr[ae]h?",
].join("|");

const HOUR =
  "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon";
const CLOCK = [
  "\\d{1,2}(?:[:.]\\d\\d)? ?(?:am|pm|a\\.m|p\\.m|ish|hrs?|h|o'?clock)",
  "\\d{1,2}:\\d\\d",
  `(?:at|by|around|after|before|from) (?:about |around |like )?(?:\\d{1,2}|${HOUR})`,
  "noon|midnight|mediodia",
  "a las? (?:\\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)",
  "(?:sobre|tipo|hacia) (?:las? )?\\d{1,2}",
  `${AR}ساعه \\S+`,
  "\\d{1,2} ?(?:مسا|صباحا|الصبح|العصر|المغرب|الليل|بالليل|م|ص)",
  "علي \\d{1,2}",
  "بعد (?:المغرب|العشا|العصر|الظهر)",
].join("|");

/** Not a date by itself, but next to a coffee it is. */
const LOOSE = [
  "today|later|soon|sometime|some time|someday|one day|after work",
  "(?:this|next|the) (?:week|weekend|month|evening|afternoon|morning)",
  "hoy|luego|pronto|algun dia|un dia|(?:el|este|proximo) (?:finde|fin de semana)|(?:esta|proxima) semana",
  "اليوم|قريب|قريبا|يوم من الايام|شي يوم|(?:[به]?هال|هذا ال|هاي ال|نهايه ال|ال)اسبوع|الويكند",
].join("|");
const TIME = `${DAY}|${CLOCK}|${LOOSE}`;

const THING = [
  "coffees?|drinks?|beers?|wine|cocktails?|dinner|lunch|brunch|breakfast|movies?|film|cinema|concert|walk|picnic|bar|ice cream|date|tacos|pizza|sushi|hike|gig|museum|bite",
  "cafe|cafecito|copas?|copita|cervezas?|canas?|birras?|chelas?|vinos?|tragos?|cena|cenar|almuerzo|almorzar|comer|desayuno|desayunar|cine|peli|pelicula|paseo|pasear|concierto|cita|helado|tapas|tomar algo|merendar",
  `${AR}(?:قهوه|كوفي|كافيه|عشا|غدا|فطور|سينما|فيلم|مطعم|مشوار|تمشيه|شاي|عصير|موعد|ايسكريم|حفله)`,
].join("|");

const SOCIAL_EN =
  "(?:meet|grab|hang|do (?:it|that|something|this)|join|see (?:you|u)|take (?:you|u)|buy (?:you|u)|show (?:you|u)|cook|come|go (?:out|together|with|there)|get (?:together|out))";
const SOCIAL_ES =
  "(?:quedar|salir|vernos|verte|verme|conocernos(?! mejor)|conocerte(?! mejor)|juntarnos|tomar|cenar|ir juntos|ir conmigo|ir contigo|venir|acompanarme|hacerlo)";
/** "we meet / go out / have dinner..." in Arabic, with any future prefix. */
const WE_AR =
  "[هحبوف]?(?:نتقابل|نلتقي|نتلاق[يا]|نتواعد|نطلع|نخرج|نروح|نجلس|نقعد|نسهر|نشرب|ناكل|نتعشي|نتغدي|نفطر|نتقهوي|نتمشي|نشوف بعض|نشوفك|نجتمع)";

const PLAN = [
  // English: an invitation, an arrangement, a yes.
  any(
    `let'?s (?:not )?(?:${SOCIAL_EN}|get|go|make|plan|have|catch|try|say|(?:${TIME})|(?:${THING}))`,
    `(?:wanna|want to|would you like to|(?:i'?d|would) (?:really |also |totally )?(?:love|like) to|love to|happy to|shall we|should we|can we|could we|we (?:should|could|can|must|have to)|why don'?t we|care to|ready to|let me|can i|could i|may i) (?:\\S+ ){0,2}?${SOCIAL_EN}`,
    `(?:wanna|want|would you like|(?:i'?d|would) (?:love|like)|fancy|care for|down for|up for|keen (?:for|on)|how about|what about|get|grab|having) (?:to (?:get|have|go for|do|try|see) )?(?:(?:a|an|some|that|the|for|quick|little|cup|of) ){0,3}(?:${THING})(?= (?:${TIME})|$| with me| together| then| or something)`,
    `(?:how|what) about (?:we|(?:on |this |next )?(?:${TIME}))`,
    `(?:thinking|hoping|aiming|wondering)(?: (?:of|about|maybe|for|on|if we|we))* (?:\\S+ )?(?:${DAY}|${CLOCK}|${THING})`,
    "wondering if (?:you|we)",
    "(?:meet|meeting) (?:up|me|you|u|there|at|on|in|for|somewhere|soon|then|irl|halfway)",
    `(?:meet|see you|catch you) (?:${TIME})`,
    "(?:when|where|if|until|till|before|once) we (?:finally )?meet",
    "(?<!\\bi )see (?:you|u|ya)|(?:can|could|will|when|should|may|do) i see (?:you|u|ya)",
    "(?:are|r)? ?(?:you|u|ya) (?:free(?! spirit)|available|around|down|in\\?)",
    `(?:i'?m|im|i am) (?:\\S+ )?(?:free|available|in|down|there|all yours|yours)(?= (?:on |at |this |next |for |after )?(?:${TIME})|$)`,
    "(?:i'?ll|i will|ill|i can|we'?ll) (?:be )?(?:there|come|pick|bring|book|reserve|join|swing|drive)",
    `(?:can|could|cant|can't) (?:do|make) (?:it|that|(?:${TIME}))`,
    `i can (?:${TIME})`,
    `(?:have|got) time (?:on |this |for )?(?:${TIME}|you)`,
    "count me in|it'?s a date|you'?re on|still on (?:for)?|works for (?:me|you|us)|good for (?:me|you)\\?",
    "(?:what|which) (?:day|time)(?: (?:works|suits|should|shall|is good|are we|do we|then)|$)",
    `we (?:should|could|can) go|(?:love|like|happy) to go$|^when$|\\d{1,2} (?:works|then|is (?:good|fine|perfect))|(?:${THING}) after$`,
    `^(?:(?:a|an|some|quick|un|una|unos|unas) )*(?:${THING})$`,
    `how(?:'?s| is| does) (?:${TIME})(?! (?:going|treating|been|so far|looking))`,
    "(?:come|join|coming|interested|wanna|you in)$|come with (?:me|us)|come along|you should come|join me|my (?:\\S+ )?is (?:open|free)",
    `(?:table|tickets?|reservation|booking) (?:for|at|on)|(?:going to|gonna|i'?ll) be (?:at|there|in|near|around|free)`,
    `(?:happy|able|love|like) to do (?:${TIME})|\\d{1,2} (?:sounds?|work)|got us`,
    "when (?:works|suits|are you free|can we|should we|shall we)",
    "come over|(?:my|your) place|pick (?:you|u) up|hang(?:ing)? out (?:with (?:me|you)|together|sometime|soon)|go out with (?:me|you)|in person|irl|date night|on a date with",
    "(?:book|reserve|save) (?:a |us |me |you )+(?:table|seat|spot)?",
    `(?:${DAY}|${CLOCK}) (?:\\S+ ){0,2}?(?:works|suits|it is|then|sounds|is (?:good|fine|great|perfect|ok|okay|free))`,
  ),
  // Spanish
  any(
    "tomamos|cenamos|almorzamos|desayunamos|quedamos|quedemos|quedaramos|nos vemos|nos veamos|veamonos|nos juntamos|juntemonos|te veo|en persona|salimos|salgamos|vayamos|hagamoslo",
    `(?:quieres|queres|quisieras|quisiera|quiero|te gustaria|me gustaria|me encantaria|te apetece|te provoca|te late|te animas a|te apuntas a|podemos|podriamos|puedo|deberiamos|hay que|ganas de|vamos a|y si|por que no) (?:\\S+ ){0,2}?${SOCIAL_ES}`,
    `(?:quieres|queres|te apetece|te provoca|te late|te animas|te apuntas|vamos|vamos a|vamos por|que tal|que te parece|que dices|hace) (?:(?:a|al|por|para|ir|un|una|unos|unas|el|la|este|esta|proximo|proxima|si) ){0,4}(?:${THING}|${DAY}|${CLOCK})(?! (?:te )?(?:fue|estuvo))`,
    "te animas|te apuntas|me apunto|cuenta conmigo|me anoto|es una cita|trato hecho",
    "te invito|te invitaria|invitarte|te recojo|recogerte|paso por ti|buscarte|te llevo|llevarte|te espero",
    "(?:estas|estoy|estaras|estare) (?:libre|disponible)|libre (?:el|este|esta|hoy)|tengo (?:tiempo|libre|un hueco)|tienes (?:tiempo|un hueco|libre)",
    "(?:me|te|nos) (?:va|viene|queda|iria|vendria) (?:\\S+ )?(?:bien|perfecto|genial|mejor)|(?:me|te|nos) (?:sirve|cuadra)",
    "(?:alli|ahi|alla) (?:estare|nos)|estare (?:alli|ahi)|(?:en )?(?:mi|tu) casa|vente|ven a|ven conmigo",
    "que dia (?:te|nos|puedes|podemos|quedamos)|a que hora(?: (?:te|nos|quedamos|puedes)|$)|cuando (?:puedes|podemos|nos|te viene)|donde nos",
    `como (?:te|os) (?:va|viene|queda) (?:el |la )?(?:${TIME})|pensando en (?:el |la )?(?:${TIME})|puedo (?:el |los |la )?(?:${DAY})`,
    "reservo|reservamos|hago (?:la |una )?reserva",
  ),
  // Arabic
  any(
    WE_AR,
    "[وفبح]?(?:[اب]?شوفك|شوفج|بشوفك|اقابلك|بقابلك|القاك|التقيك|التقي (?:بك|فيك)|اعزمك|عزمتك|عازمك|معزومه?|امرك|امر عليك|بمرك|اخذك|باخذك|اجيك|بجيك|اجي لك|اوصلك|انتظرك|بانتظارك|استناك|هستناك)",
    "تعالي?|(?:تجي|تجين|تيجي|تطلع|تطلعي|تطلعين|تروح|تروحي|تروحين|تخرج|تخرجي) (?:معي|معاي|معايا|وياي|عندي)",
    "فاضيه?|متفرغه?|تفضين?|متاحه?|عندك وقت|عندي وقت",
    "[وب]?(?:يناسبني|يناسبك|يناسبنا|تناسبني|تناسبك|مناسبني|يناسب)",
    "(?:عندي |عملت )?(?:حجز|حجزت|حاجز|بحجز|طاوله)|اتفقنا|موعدنا|متفقين|نتفق|(?:اكون|بكون|هكون|حكون) (?:هناك|موجوده?)|وجها? لوجه|بيتي|بيتك",
    `(?:(?:ما|وش|شو|ايش|ايه|شنو) ?رايك|شرايك|رايك|ودك|تبين?|تبغين?|تبغي|بدك|بدكي|عايزه?|حاب|حابه|خلينا|خلنا|يلا|يالله) (?:\\S+ ){0,2}?(?:${THING}|${DAY}|${CLOCK})`,
  ),
  /(?<![\p{L}])(?:n[ei]tla3|n[ei]t2abal|n[ei]tgabal|n[ei]lta2[ia]|nshoof(?:ak|ik)?|nshuf|ashoofa?k|fad[iy]a?)(?![\p{L}])/u,
  // The whole message is a time: "8?", "around 7 then".
  /^\W*(?:(?:around|like|say|maybe|tipo|علي) )?\d{1,2}(?: ?ish)?(?: then)?\W*\?\W*$/u,
];

/** What people say when they meet for the first time in a chat. */
const GREETING = any(
  "(?<!\\bbe )(?:nice|great|lovely|good|pleased|glad|happy) to (?:finally )?meet (?:you|u)",
  "(?:encantad[oa]|encantad[oa]s|placer|gusto) (?:de |en )?conocerte",
);

/** Their day, not ours: something past, a habit, own errands, a wish. */
const STORY = any(
  "was|were|did|didn'?t|had|went|got|spent|saw|came|made|took|ate|slept|watched|last|ago|yesterday|been|won|ran",
  "(?!need|indeed|wed|speed|feed)\\p{L}{3,}ed",
  "every|usually|always|often|never|most|each|normally|sometimes|(?:mon|tues|wednes|thurs|fri|satur|sun)days?(?: (?:mornings|nights|evenings|afternoons))|(?:mon|tues|wednes|thurs|fri|satur|sun)days",
  "(?:i'?m|im|i am|i'?ll be) (?:\\S+ )?(?!thinking|meeting|coming|hoping|picking|booking|seeing|waiting|counting|looking|bringing|planning|leaning|feeling|wondering|proposing|suggesting|taking|heading|aiming)\\p{L}+ing",
  "i (?:also |just |only |have to |need to |gotta )?(?:work|start|finish|wake|get up|train|teach|fly|leave|study)",
  "i(?:'?ve| have| got| have got) (?:a|an|my|to|work|class|training|exams?)",
  "do you (?:work|train|study)",
  "how'?s|how (?:is|are|was|did)|happy(?! to)|good luck|(?:talk|tell (?:you|u)) (?:\\S+ )?tomorrow|enjoy|have (?:a|an) (?:\\S+ )?(?:good|great|nice|lovely|fun|day|weekend|one)|have fun|blues|busy|ugh|^(?:just )?going to(?! be )|can'?t wait for|my \\S+ is|hope your|thank|tgif|can'?t come soon",
  "fue|fui|fuimos|era|estaba|estuve|estuvo|estuvimos|hice|hizo|hicimos|tuve|tuvo|pasado|ayer|anoche|vi|dormi|sali|comi|trabaje|(?:he|ha|has|hemos|han) \\p{L}+(?:ado|ido|sto|cho)",
  "\\p{L}{2,}(?:abas?|abamos|aste|iste|aron|ieron)",
  "siempre|normalmente|suel[oe]s?|cada|todos|nunca|los (?:lunes|martes|miercoles|jueves|viernes|sabados|domingos)",
  "estoy \\p{L}+ndo|trabajo|trabajas|curro|entreno|estudio|tengo (?:que|un|una|trabajo|clase|examen)|me toca|voy (?:a|al)(?! (?:las?|estar) )",
  "feliz|suerte|disfruta|que tengas|que pases|(?:como|que tal) (?:tu|va tu|te)",
  "[وف]?(?:كان|كانت|كنت|كنا|رحت|رحنا|سويت|عملت|شفت|نمت|اشتغلت|قضيت|حضرت|جلست|سهرت|طلعت|لعبت|سافرت|امس|امبارح|مبارح|البارحه?)|الماضي|اللي فات|الفايت",
  `كل (?:يوم|اسبوع|${DAY})|دايما|دايم|عاده|غالبا`,
  "[وب]?(?:اشتغل|بشتغل|شغاله?|مشغوله?|دوامي|اداوم|مسافره?|بسافر)|عندي (?!وقت|فراغ)\\S+",
  "مباركه?|بالتوفيق|موفقه?|استمتعي?|يومك|سعيده?",
);

const ONE_DAY = any(DAY);
const ONE_CLOCK = any(CLOCK);
const WITH_TIME = any(TIME);
const WITH_THING = any(THING);
const ONLY_DAY = new RegExp(`^(?:(?:and|on|y|el|و|يوم) ?)*(?:${DAY})$`, "u");
const YES = any(
  "yes|yeah|yep|yup|sure|ok|okay|k|deal|perfect|great|absolutely|definitely|of course|works|sounds|cool|done|agreed|love (?:it|that)|i'?m in|can'?t wait",
  "si|vale|claro|dale|perfecto|genial|venga|hecho|listo|me encanta|de acuerdo|por supuesto|seguro",
  "نعم|ايه|اي|ايوه|اوكي|اوك|تمام|اكيد|طبعا|موافقه?|يلا|ماشي|حلو|زين|ابشري?|تم|طيب",
);

/**
 * "plan": an invitation, an arrangement, or a question about a coming day.
 * "maybe": only names a coming day or time, outside a story. Else null.
 */
const planIn = (text: string): "plan" | "maybe" | null => {
  const found = plain(text)
    .split(/(?<=[!?؟\n])|\.(?!\d)/)
    .flatMap((sentence) => {
      const said = sentence.replace(GREETING, " ");
      const asks = /[?؟]/.test(said);
      const parts = said
        .split(/[,،;:](?!\d)|(?:^| )(?:but|pero|بس|لكن)(?= )/u)
        .map((part) =>
          part
            .replace(/[^\p{L}\p{N}' .:]+/gu, " ")
            .replace(/\s+/g, " ")
            .trim(),
        )
        .filter(Boolean);
      const story = parts.some((part) => STORY.test(part));
      return parts.map((part, i) => {
        if (PLAN.some((plan) => plan.test(part))) return "plan";
        const asked = asks && i === parts.length - 1;
        // "Saturday, I went hiking": the day belongs to the story next to it.
        if (ONLY_DAY.test(part) && story) return asked && i > 0 ? "plan" : null;
        const day = ONE_DAY.test(part);
        const clock = ONE_CLOCK.test(part);
        // "Did you say Friday at 8?" asks about an appointment, story or not.
        if (asks && day && clock) return "plan";
        if (STORY.test(part)) return null;
        if (WITH_TIME.test(part) && WITH_THING.test(part)) return "plan";
        if (!day && !clock) return null;
        return asked || (day && clock) ? "plan" : "maybe";
      });
    });
  return found.find((x) => x === "plan") ?? found.find(Boolean) ?? null;
};

/** The text itself proposes or accepts a meeting (or may do so). */
export const setsPlan = (text: string) => planIn(text) !== null;

/** How far back a plan is still what the chat is about. */
const LIVE = 8;

/**
 * Sending `text` in this chat may set a meeting: it says so itself, it answers
 * the match's own invitation, or it says yes while a plan is being discussed.
 */
export const planInChat = (
  messages: Conversation["messages"],
  text: string,
): boolean => {
  if (setsPlan(text)) return true;
  const lastMine = messages.findLastIndex((m) => m.role === "me");
  const unanswered = messages.slice(lastMine + 1).slice(-LIVE);
  const theirs = new Set(unanswered.map((m) => planIn(m.content)));
  if (theirs.has("plan")) return true;
  // "8 on Friday." then "perfect!"; "busy day tomorrow" then "same haha" is fine.
  return (
    YES.test(plain(text)) &&
    (theirs.has("maybe") ||
      messages.slice(-LIVE).some((m) => planIn(m.content) === "plan"))
  );
};
