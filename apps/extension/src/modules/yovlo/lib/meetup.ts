import type { Conversation } from "./storage";

/**
 * Does a text set a meeting: propose one, or say yes to one? Autopilot sends
 * without a human look, so an unclear day or time counts as a yes and waits
 * for the user; a day in a plain story ("I was hiking Saturday") does not.
 * English, Spanish and Arabic (dialects, any gender), checked together: people
 * mix them. Word lists can't know every hint ("your neighborhood or mine"), so
 * the prompt also forbids plans and one hit holds the whole chat (planInChat). Word lists run on `plain` text: no accents, one Arabic spelling.
 */
const plain = (text: string) =>
  text
    .normalize("NFC")
    .replace(FUTURE, "iremos")
    .replace(PRETERITE, "ayer")
    .normalize("NFKD")
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[’‘`]/g, "'")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ء/g, "")
    .toLowerCase()
    .slice(0, READ);

/** Characters read of one message; one symbol can unfold into eighteen. */
const READ = 1000;

/** "jugué", "cené", "salió": past only by the accent `plain` drops. */
const PRETERITE =
  /(?<!\p{L})(?!(?:caf|qu|as|aqu|all|ah|porqu)[éí](?!\p{L}))\p{L}{2,}(?<!r)[éíó](?!\p{L})/giu;

/** "estaré", "iré": the accent also tells these from other words. */
const FUTURE =
  /(?<!\p{L})(?:estar|ser|ir|llevar|har|pasar|traer|llamar|buscar|esperar|tendr|podr|recoger|invitar|cocinar|llegar)é(?!\p{L})/giu;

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
  // Without "the" most of these are plain numbers ("three years").
  "(?:[وفبلع]|ها)?ال(?:احد|اثنين|اتنين|ثلاثا?|تلاتا?|اربعا?|خميس|جمعه|سبت)",
  "(?:لل|[وفبل])?(?:ثلاثا|خميس|جمعه|سبت)",
  "(?:the )?\\d{1,2}(?:st|nd|rd|th)|el \\d{1,2}|يوم \\d{1,2}",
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
  "coffees?|drinks?|beers?|wine|cocktails?|dinner|lunch|brunch|breakfast|movies?|film|cinema|concert|walk|picnic|bar|ice cream|date|tacos|pizza|sushi|hike|gig|museum|bite|pints?|glass|meal|food|snacks?|boba|matcha|espresso|ramen|burgers?|game|party|karaoke|bowling|dancing|show|exhibition|festival|beach|park",
  "cafe|cafecito|copas?|copita|cervezas?|canas?|birras?|chelas?|vinos?|tragos?|cena|cenar|almuerzo|almorzar|comer|desayuno|desayunar|cine|peli|pelicula|paseo|pasear|concierto|cita|helado|tapas|tomar algo|merendar|fiesta|playa|parque|exposicion|partido|karaoke|bailar",
  `${AR}(?:قهوه|كوفي|كافيه|عشا|غدا|فطور|سينما|فيلم|مطعم|مشوار|تمشيه|شاي|عصير|موعد|ايسكريم|حفله|بحر|حديقه|كورنيش|مول|بولينج|مباراه|معرض)`,
].join("|");

const SOCIAL_EN =
  "(?:meet|grab|hang|do (?:it|that|something|this)|join|see (?:you|u)|take (?:you|u)|buy (?:you|u)|show (?:you|u)|cook|come|go (?:out|together|with|there)|get (?:together|out))";
const SOCIAL_ES =
  "(?:quedar|salir|vernos|verte|verme|conocernos(?! mejor)|conocerte(?! mejor)|juntarnos|tomar|cenar|ir juntos|ir conmigo|ir contigo|venir|acompanarme|hacerlo)";
/** "we meet / go out / have dinner..." in Arabic, with any future prefix. */
const WE_AR =
  "[هحبوف]?(?:نتقابل|نلتقي|نتلاق[يا]|نتواعد|نطلع|نخرج|نروح|نجلس|نقعد|نسهر|نشرب|ناكل|نتعشي|نتغدي|نفطر|نتقهوي|نتمشي|نشوف بعض|نشوفك|نجتمع)";

/**
 * Grammar rather than words: "we", "us" and "I will" about the future are
 * rare in small talk and common in plans. A story in the same part wins.
 */
const TOGETHER = any(
  "we'll|we'd|us|our|ours|shall|both of us|side by side",
  "i(?:'ll| will|'d be) (?!tell|never|admit|say|be honest|try|have to|always|take that|give you that|definitely check|look|google)\\p{L}+",
  "nuestr[oa]s?|(?!estamos |somos |tenemos |vamos a ver|hablamos |llevamos )(?<!no )\\p{L}{2,}(?:amos|emos|imos)(?<!ambos|extremos|ultimos|proximos|mismos)",
  "(?:بن|هن|حن)\\p{L}{3,}|(?:راح |رح )(?:ا|ن)\\p{L}{2,}|لنا|طلعتنا|موعدنا|بكون|بمر|جنب بعض",
  "kiss|hug|cuddle|hold(?:ing)? hands|hotel|lobby|your (?:neighbou?rhood|street) or mine|calendar",
  "beso|besarte|abrazo|abrazarte|(?:tu|el) \\S+ o el mio|hotel|agenda|entre semana|un rato",
  "ا?حضنك|ابوسك|بوسه|رقصه|ارقص|فندق|بالجدول|اتفاق|رفقه|نتصادف",
);

const PLACE =
  "(?:bars?|cafe|place|places|spots?|city|town|neighbou?rhood|restaurants?|side|area|beach|park|market|trail|gym|club|studio|house|flat|apartment)";

/** Wider classes than the phrases below: who + a joint thing, whatever it is. */
const JOINT = [
  // English: "we should ...", "let's ...", "... together / with me", calls.
  any(
    "we (?:\\p{L}+ly )?(?:should|could|must|gotta|need to|have to|ought to)(?! (?:\\p{L}+ly )?(?:be|get along|have been)(?![\\p{L}]))",
    "let'?s(?! (?:see|be|face|hear|hope|pretend|agree|not|just say|keep (?:it|chatting|talking)|start (?:with|over))(?![\\p{L}]))",
    "(?:we|us|you and (?:me|i)|me and (?:you|u)|both of us) (?:\\S+ ){0,8}?together",
    "why (?:don'?t|not)(?: (?:you|u|we))? (?:show|come|take|join|call|meet|bring|pick|stop|swing|drop|cook|teach|go|try|do|grab|get|continue)",
    "fancy (?:a|an|some|going|doing|\\p{L}+ing)",
    "(?:continue|finish|settle|discuss|talk|chat|catch up|debate)(?: \\S+){0,4} (?:over|in person|in real life|face to face)",
    `(?:show|take) (?:me|you|u|us) (?:around|out|to|there)|show (?:me|you|u|us) (?:your|the|my|that|some|a) (?:\\S+ ){0,3}${PLACE}`,
    "(?:video|phone|voice) (?:call|chat)|facetime|call (?:me|you|u)(?! (?:a|crazy|old|weird))|(?:give|have) (?:me|you|u|a) (?:a )?(?:call|ring)|over the phone|on the phone",
    `(?:you|u|i'?ll|i|let me|please) (?:can |get to )?(?:pick|choose|decide on) (?:the|a|our|where|when) ?(?:\\S+ )?(?:${PLACE}|time|day|date|movie|film|wine|food)?|you decide where|you decide when|surprise me`,
    "i'?ll (?:\\p{L}+ )?(?:cook|make|buy|treat|get|cover|show|take|teach|save|call|text you when|wear|be wearing|be waiting|host) (?:you|u|us|it|the|a|dinner|for)?",
    "(?:drinks?|dinner|lunch|coffee|round|food|it|this one) (?:is |are |'?s )?on me|(?:dinner|lunch|coffee)'?s on me|my treat|(?:i|you) owe (?:you|u|me) (?:a|an|one|some)",
    "(?:next time|when|whenever|if) (?:you'?re|ur|you are|i'?m|you come|you get|you'?re ever) (?:\\S+ )?(?:in town|in the area|around|over here|here|nearby|visiting|there)",
    "(?:come|stop|swing|drop|pop) (?:by|over|round|to|see|watch|with|visit|through|out|and)|bring your|bring (?:a|the|some) (?:\\S+ )?(?:wine|friend|jacket|swimsuit|snacks)",
    "(?:go|come|try|do|watch|eat|dance|cook|play|walk|hike|explore|travel|share|spend|join|run|ride|swim|sing) (?:\\S+ ){0,5}?with (?:me|you|u|us)",
    "real life|off (?:the|this) app|off tinder|take this offline|(?:meet|meeting) (?:your|this|that|the famous)|when (?:am i|do i get to|can i|will i) (?:meet|see|meeting|seeing|try|taste)",
    "you should (?:\\p{L}+ )?(?:let me|come|visit|join|see my|try my)|would you be (?:\\p{L}+ )?(?:up|down|into|interested|free|open)|i'?m game|if you'?re game|shall (?:i|we)",
    `(?:same|what) (?:time|place) (?:next|tomorrow|on|${DAY})|it'?s settled|settled then|pencil (?:me|us|you|it) in|by (?:the|that) (?:entrance|fountain|station|door|gate)|outside the`,
    "(?:half|quarter) (?:past |to )?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)",
    "our (?:first |second |next )?date|beat (?:me|you) at|how do you feel about (?:a|an|some|going|\\S+ing|(?:mini )?golf|pool)|(?:movie|game|date|wine|pizza) night|at mine|at yours|steal you|borrow you|(?:hiking|gym|running|travel|dinner|drinking|dance) (?:buddy|partner)",
  ),
  // Spanish
  any(
    "(?:nos )?(?:podriamos|deberiamos|tendriamos que|tenemos que)(?! (?:ser|decir)(?![\\p{L}]))|vamos (?:a (?!ver|hablar|decir)|al|por|juntos)\\S+|vamos$",
    "(?<!viv(?:imos|en|ian) |crecimos )junt[oa]s",
    "(?:ir|vas|venir|vienes|salir|sales|bailar|cenar|comer|cocinar|pasear|viajar|jugar|ver|tomar|quedar|estar|probar|correr|vengas|vinieras|salgas) (?:\\S+ ){0,4}?(?:conmigo|contigo)",
    "(?:te|os) (?:vienes|venis|sumas|unes|acercas|pasas|animarias|apuntarias|hace)|(?:me|te) acompan(?:as|o|arias|aria)|acompaname|acompanarte|que (?:vengas|vinieras|vengais)|vienes (?:a|al|con|conmigo)$|vienes (?:a|al) \\S+",
    "ven (?:a|al|con|y|cuando|pronto)|pasate|pasa por|asomate|cuando (?:vengas|vaya|estes)|si (?:vienes|vengo|pasas por|estas por)",
    "(?:eliges|elige|elijo|escoges|escoge|escojo|decides|decide|pones|pon) (?:tu |yo )?(?:el|la|un|una|donde|cuando|sitio|lugar|dia|hora)|(?:tu|vos) (?:eliges|elegis|decides|escoges)|sorprendeme",
    "(?:video)?llamada|videollamada|llamame|te llamo|llamarte|llamarnos|(?:hablar|hablamos|hablemos) por (?:telefono|video)",
    "(?:ensename|muestrame|llevame|me ensenas|me muestras|me llevas|ensenarte|mostrarte|te enseno|te muestro|te llevo) (?!una foto|fotos?)(?:tu|mi|la|el|ese|esa|un|una|a|al|por|donde)",
    "te (?:cocino|preparo|debo|compro)|me debes|(?:yo pago|la pago yo|pago yo|corre por mi cuenta|por mi cuenta)|(?:primera )?ronda",
    "(?:seguimos|seguir|continuamos|continuar|terminamos) (?:\\S+ ){0,4}?(?:con|en|tomando|frente)|cara a cara|en la vida real|fuera de (?:la app|tinder|aqui)|nos conocemos|conocernos por fin",
    "(?:hacemos|echamos|jugamos|bailamos|cocinamos|comemos|bebemos|probamos|paseamos|corremos|escapamos|brindamos)|nos (?:tomamos|escapamos|vamos|podriamos|podemos)|que (?:\\S+ )?(?:quedemos|vayamos|salgamos|nos veamos)",
    "misma hora|mismo (?:sitio|lugar)|en la (?:puerta|estacion|entrada)|frente (?:a|al)|(?:dos|un par de) entradas|entradas para|puedes (?:a las?|el|manana)|(?:haces|harias) algo|trae (?:a )?tu|necesito (?:companer[oa]|compania)|vas por tu",
  ),
  // Arabic: "I ... with you", "can we / let's / where do we ...", calls.
  any(
    "[وفبهح]?(?:ا|ي|ت)?(?:طلع|خرج|روح|تعشي|تغدي|تقهوي|جلس|قعد|سهر|تمشي|مشي|شرب|كل|رقص|سافر|لعب|طبخ|فطر|جي|جرب|نزل|سبح)(?:ي|ين)? (?:\\S+ ){0,3}?(?:معك|معاك|معج|معكي|معاكي|وياك|وياج|وياكي|معي|معاي|معايا|وياي)",
    "(?:ممكن|خلينا|خلنا|يلا|يالله|يالا|لازم|المفروض|(?:ليش|ليه) ما|شرايك|رايك|ما تيجي|تعالي?|نفسي|ودي|ابي|حاب|حابه|بدي|عايزه?) (?:ان |انا )?[هحب]?ن(?!تعرف(?! علي (?:ارض|الحقيقه|الواقع))|حكي|تكلم|سولف|كمل|كون|قول|شوف$|وم$|اس$|فس)\\p{L}{2,}",
    "(?:متي|وين|امتي|فين|اين) (?:راح |رح )?[بهح]?ن\\p{L}{3,}",
    "سوا|سويا|مع بعض(?:نا)?|انا واياك[يم]?|انا وانتي?$|(?:علي )?(?:ارض الواقع|الواقع|الحقيقه)|في الحقيقه|(?:وجه|وش) (?:ل|ب)(?:وجه|وش)",
    "(?:اتصل|اتصلي|بتصل|كلميني|كلمني|اكلمك|بكلمك|دقي|دق)(?: (?:علي|فيني|بي|عليك|فيك))?|نتصل|مكالمه|(?:نحكي|كول|نتكلم) فيديو|فيديو كول|تلفون",
    "اختاري|اختار (?:انت|المكان|اليوم|الوقت)|(?:انت|انتي) (?:تختار|تختارين|تختاري|قرر|قرري)|المكان (?:عليك|عندك)|اختيارك|حددي?|تحددين",
    "[وب]?(?:وريني|اوريك|بوريك|فرجيني|فرجيك|خذني|خذيني|خدني|خديني|توديني|وديني|اوديك|بوديك|تاخذني|تاخذيني)",
    "علي حسابي|حسابي|عزومتي|عزومه|(?:انا )?عازم\\p{L}*|[وبا]?(?:اعزم|ادعو|بعزم)\\p{L}*|ضيافتي|ضيفتي|(?:العشا|الغدا|القهوه) علي",
    "(?:تجي|تجين|تيجي|تيجين|تجيني)(?! علي بال)|(?:زوريني|زورني|ازورك|تزوريني|تشرفين|تنورين|نوريني|احضري|مري?|تمرين?) ?(?:علي|بي|عندي)?$|(?:مري?|تمرين?) (?:علي|عليك|عندي|من)|اذا (?:جيتي?|جيت|كنتي? ب)",
    "(?:ترغبين?|تودين|تود|تمانعين?|ما ودك|ماودك) (?:\\S+ )?\\S+|بطبخلك|اطبخ لك|اطبخلك|بسويلك",
    "نفس (?:الوقت|المكان)|قدام (?:ال)?\\S+|عند (?:باب|المدخل|البوابه)|تذكرتين|تذاكر|تقدرين? (?:علي|تجي|تطلع)\\S*|عندك شي|فينك|لحالك|رفيقه? (?:\\S+)?|عندي (?:بالبيت|في البيت)|اشوفك|جيبي",
  ),
  // The practical side of meeting: getting there, bringing, paying, waiting.
  any(
    "(?<!any )plan(?!et)s?|looking forward|on my way|the address|my address|nearby|downtown|rain check|raincheck|overdue|where and when|when and where|(?:^|tell me |but |so )where$|rooftop|my couch|home alone|(?:roommate|flatmate|parents)(?:'s| is| are)? away|place to myself",
    "(?:want|wanna|would you (?:like|want)) (?:to )?(?:go to|check out|try|visit|hit|explore|catch) (?:the|that|this|a|an|some|our)|(?:what|which|any) (?:day|time|evening|night) (?:is|are|works|would)|i'?m free(?! spirit)",
    `(?:are|r) we (?:doing|going|on|good|still)|we'?re (?:going|doing|on|meeting)|i'?m going (?:${TIME})|ready (?:in|by|at|when)|in (?:\\d+|ten|fifteen|twenty|thirty|an|half an|a few|five) (?:min|minutes?|hours?|hour)|(?:${HOUR}) (?:thirty|fifteen|forty)|half an hour`,
    "(?<!agree |wrong |live |lives |lived |living |okay |ok |bear |was |were |stuck |came |went |honest |up )with me|(?:find|text|ring|dm) me (?:at|in|by|when|if|on|up|near)|let me know (?:when|if you|where)|hear (?:you|your voice)|real (?:conversation|date|chat)|face(?:s)? to (?:the|a) name",
    "(?:buys?|pays?|paying|pay for|buying)|(?:room|seat|spot|space) (?:for|in)|your turn to|get your|put your|dress (?:warm|up|nice|code)|(?:a|the) tour|buddies|bring (?:your|the|a|some)|hop (?:on|in)|waiting (?:at|for you)|say the word|cross (?:the )?(?:town|city)|could handle",
  ),
  any(
    "(?:quieres|queres|te gustaria|te apetece) (?:ir|pasar|pasarte|probar|visitar|acercarte)(?! de) (?:al?|por|el|la|un|una|ese|esa)|puedo (?:ir|pasar|llevar|acercarme)|conduzco|un momento para|(?:cerca|junto) (?:al?|del?)",
    "suena a plan(?:azo)?|planazo|(?:un|buen|el) plan|la direccion|mi direccion|direccion$|(?:^|y |bien |dime )donde$|sitio y hora|lugar y hora|voy para (?:alla|alli)|para alla|en (?:\\d+|diez|quince|veinte|treinta|unos) minutos|media hora|(?:cerca|lejos) (?:de|del|cuando)|estes cerca|por aqui cerca|el centro|del centro",
    "conmigo|buscame|avisame|(?:tu |yo )?(?:traes|traigo|llevas) (?:la|el|los|las|algo|un|una)|pagas?|pago|te toca a ti|te toca (?!el corazon)|pendientes?|sobra(?:n)?|hueco|azotea|mi sofa|mi piso|no esta (?:este|en casa)|deseando|ganas de (?:que|ver)|de verdad$|cara$|llamadita|apuntate|animate|subete|abrigate|ponte (?:el|la|algo|guap)|cruzaria",
    "(?:diez|once|doce|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve) y (?:media|cuarto)",
  ),
  any(
    "(?:اذا|لو) (?:حابه?|تبين?|ودك|فاضيه?|حبيتي?)|[وب]?(?:ال)?عنوان\\p{L}*|(?:صرتي?|كنتي?) قريبه?|(?:بعيده?|قريبه?) (?:عن|من)|وسط (?:البلد|المدينه)|(?:انا )?جايه?|طالعين|طالعه|رايحين|(?:دقيقه|دقايق|نص ساعه|ربع ساعه)|انا معك|ما عندي مانع|(?:^|طيب |تمام )(?:وين|فين)$|اي ساعه|المكان والوقت|الوقت والمكان",
    "(?:تحبين?|تبين?|ودك|بدك|تبغين?) ت(?:روح|طلع|جي|جرب|شوف|زور)\\p{L}*|اقدر (?:اجي|اخذ|امر|اوصل|اروح)\\p{L}*|انا اسوق|(?:اي يوم|اي وقت) \\S+|[بو]?مكالمه",
    "[يتان]?دفع|(?:ال)?حساب علي|[وب]?(?:البسي?|اركبي?)|مؤجله?|موجله?|متحمسه?|كرسي|طاول\\p{L}+|\\p{L}{0,2}ستن[اي]\\p{L}*|(?:علي|في) الطبيعه|دورك|[نب]?(?:نسوي\\p{L}*)|\\p{L}+ (?:ونص|وربع)|(?:بارسل|برسل|ارسل) ?لك|(?:افرجك|ابوريك)|دوريني|دور عليي|ابطي|لا تتاخر\\p{L}*",
  ),
  any("علي (?:ال)?(?:فنجان|كوب|كاس|كوبايه|قهوه|شاي|عصير)"),
  // The thing itself, offered: "dinner again?", "un paseo por la playa?".
  new RegExp(
    `^(?:maybe |quizas |يمكن )?(?:(?:a|an|some|un|una|unos|unas) )?(?:${THING})(?: again| otra vez|(?: (?:at|in|by|on|near|por|en|junto|علي|في|عند|جنب) .+))$`,
    "u",
  ),
];

const PLAN = [
  ...JOINT,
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
];

/** Asked as a time and nothing else: "8?", "maybe eight", "around 7 then". */
const BARE_TIME = new RegExp(
  `^(?:(?:or|so|around|like|say|maybe|tipo|como|علي|يمكن|الساعه) )*(?:(?:1[0-2]|[1-9])(?::\\d\\d)?|${HOUR})(?: ?ish)?(?: then| entonces)?$`,
  "u",
);
/** "8 on Friday", "viernes 8": a number next to the day is an hour. */
const DAY_HOUR = any(
  `(?:1[0-2]|[1-9])(?: on| el| يوم)? (?:${DAY})`,
  `(?:${DAY}) (?:1[0-2]|[1-9])`,
);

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
  "^(?:just |still |probably )?(?!getting|grabbing|having|meeting|picking|bringing|seeing|taking|thinking|hoping)\\p{L}{3,}ing|^\\p{L}+ndo",
  "(?:i'?m|im|i am|i'?ll be) (?:\\S+ )?(?!thinking|meeting|coming|hoping|picking|booking|seeing|waiting|counting|looking|bringing|planning|leaning|feeling|wondering|proposing|suggesting|taking|heading|aiming)\\p{L}+ing",
  "i (?:also |just |only |have to |need to |gotta )?(?:work|start|finish|wake|get up|train|teach|fly|leave|study)",
  "i(?:'?ve| have| got| have got) (?:a|an|my|to|work|class|training|exams?)",
  "do you (?:work|train|study)",
  "how'?s|how (?:is|are|was|did)|happy(?! to)|good luck|(?:talk|tell (?:you|u)) (?:\\S+ )?tomorrow|enjoy|have (?:a|an) (?:\\S+ )?(?:good|great|nice|lovely|fun|day|weekend|one)|have fun|blues|busy|ugh|^(?:just )?going to(?! be )|can'?t wait for|my \\S+ is|hope your|thank|tgif|can'?t come soon",
  "fue|fui|fuimos|era|estaba|estuve|estuvo|estuvimos|hice|hizo|(?:veo|leo|cocino|duermo|juego)|hicimos|tuve|tuvo|pasado|ayer|anoche|vi|dormi|sali|comi|trabaje|(?:he|ha|has|hemos|han) \\p{L}+(?:ado|ido|sto|cho)",
  "\\p{L}{2,}(?:abas?|abamos|aste|iste|aron|ieron)",
  "siempre|normalmente|suel[oe]s?|cada|todos|nunca|los (?:lunes|martes|miercoles|jueves|viernes|sabados|domingos)",
  "estoy \\p{L}+ndo|trabajo|trabajas|curro|entreno|estudio|tengo (?:que|un|una|trabajo|clase|examen)|me toca|voy (?:a|al)(?! (?:las?|estar) )",
  "feliz|suerte|disfruta|que tengas|que pases|(?:como|que tal) (?:tu|va tu|te)",
  "[وف]?(?:كان|كانت|كنت|كنا|رحت|رحنا|سويت|عملت|شفت|نمت|اكلت|شربت|طبخت|اشتغلت|قضيت|حضرت|جلست|سهرت|طلعت|لعبت|سافرت|امس|امبارح|مبارح|البارحه?)|الماضي|اللي فات|الفايت",
  `كل (?:يوم|اسبوع|${DAY})|دايما|دايم|عاده|غالبا`,
  "(?:[وف]?ب|عم |عم ب|قاعده? |قاعده? ب|جالسه? |جالسه? ا)(?:ا|ت)?(?:تفرج|فرج|درس|نام|طبخ|سمع|قرا|كتب|رتب|نظف|ذاكر|تمرن|شاهد|تابع|شوف|شتغل)(?!ك)",
  "[وب]?(?:اشتغل|بشتغل|شغاله?|مشغوله?|دوامي|اداوم|مسافره?|بسافر)|عندي (?!وقت|فراغ)\\S+",
  "مباركه?|بالتوفيق|موفقه?|استمتعي?|يومك|سعيده?",
);

const ONE_DAY = any(DAY);
const OFFERS_DAY = new RegExp(
  `^(?:(?:maybe|this|next|on|el|este|يوم) )*(?:${DAY})(?![\\p{L}])`,
  "u",
);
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
  const read = plain(text.slice(0, READ));
  // Cut: what it goes on to say is unknown, so it counts as a plan.
  if (text.length > READ || read.length === READ) return "plan";
  const found = read.split(/(?<=[!?؟\n])|\.(?!\d)/).flatMap((sentence) => {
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
      if (asked && BARE_TIME.test(part)) return "plan";
      // "Saturday, I went hiking": the day belongs to the story next to it.
      if (ONLY_DAY.test(part) && story) return asked && i > 0 ? "plan" : null;
      const day = ONE_DAY.test(part);
      const clock = ONE_CLOCK.test(part);
      // "Did you say Friday at 8?" asks about an appointment, story or not.
      if (asks && day && clock) return "plan";
      // "Friday after work?" offers the day it opens with.
      if (asked && OFFERS_DAY.test(part)) return "plan";
      if (STORY.test(part)) return null;
      if (TOGETHER.test(part)) return "plan";
      if (asked && /^ن(?!وم|اس|فس)\p{L}{3,}/u.test(part)) return "plan";
      if (WITH_TIME.test(part) && WITH_THING.test(part)) return "plan";
      if (DAY_HOUR.test(part)) return "plan";
      if (!day && !clock) return null;
      return asked || (day && clock) ? "plan" : "maybe";
    });
  });
  return found.find((x) => x === "plan") ?? found.find(Boolean) ?? null;
};

/** The text itself proposes or accepts a meeting (or may do so). */
export const setsPlan = (text: string) => planIn(text) !== null;

/** Where, when, what to bring: the talk of people about to meet. */
const DETAILS = any(
  "where|when|wear|bring|park|time|place|there|address|book|dress|directions",
  "donde|cuando|hora|sitio|lugar|llevo|traigo|alli|ahi|direccion|ropa",
  "وين|فين|اين|متي|امتي|الساعه|المكان|البس|اجيب|هناك|العنوان|الموقع",
);

/** The reply asks about something else: a real question, no yes, no details. */
const changesSubject = (text: string) => {
  const said = plain(text);
  return (
    /[?؟]/.test(said) &&
    said.split(/\s+/).length >= 4 &&
    !YES.test(said) &&
    !DETAILS.test(said)
  );
};

/** Messages back that a meeting still counts as what the chat is about. */
const WINDOW = 30;

/**
 * Sending `text` here by itself could settle a meeting. True for every text
 * once either side raised one: a harmless line can still read as a yes. It
 * ends when that message is over WINDOW messages back, or, for a date planned
 * in YOVLO, once its time has passed (messages after it count anew).
 */
export const planInChat = (
  { messages, date }: Pick<Conversation, "messages" | "date">,
  text: string,
  now = Date.now(),
): boolean => {
  if (setsPlan(text)) return true;
  const planned = date?.when ? Date.parse(date.when) : Number.NaN;
  if (planned > now) return true;
  const recent = messages
    .slice(-WINDOW)
    .filter((m) => !(planned <= now && Date.parse(m.sentAt ?? "") <= planned));
  if (recent.some((m) => planIn(m.content) === "plan")) return true;
  // They only named a coming day: any answer but a new subject may be a yes.
  const unanswered = recent.slice(
    recent.findLastIndex((m) => m.role === "me") + 1,
  );
  return (
    unanswered.some((m) => planIn(m.content) === "maybe") &&
    !changesSubject(text)
  );
};

/**
 * What the model's "nothing about meeting" belongs to: this exact text, with
 * the chat exactly here. Any edit or new message makes it another key.
 */
export const clearedKey = (c: Pick<Conversation, "messages">, text: string) => {
  const last = c.messages.at(-1);
  return JSON.stringify([text, c.messages.length, last?.role, last?.content]);
};
