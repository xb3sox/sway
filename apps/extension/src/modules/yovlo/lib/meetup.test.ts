import { describe, expect, it } from "vitest";

import phrases from "./__fixtures__/meetup-phrases.json";
import { planInChat, setsPlan } from "./meetup";

/** Proposes, accepts or may accept a meeting: only the user sends these. */
const MEETING = [
  "Fancy a pint later?",
  "We should check out that new ramen spot together",
  "Let's continue this over a glass of wine",
  "Why don't you show me your favorite bar?",
  "Let's hop on a video call later",
  "Tú eliges el lugar",
  "¿te vienes a la fiesta?",
  "ودي أطلع معك",
  "ممكن نتعرف على أرض الواقع؟",
  "maybe 8?",
  "eight?",
  "you should come to the beach with my friends Saturday",
  "Friday, 8 pm.",
  "Maybe Saturday",
  "Saturday or Sunday?",
  "I had fun Friday, same time tomorrow?",
  "I went there Friday, wanna go Saturday?",
  "Deal! Friday at 8",
  "haha ok Friday",
  "im free fri",
  "Can't do Friday, Sunday?",
  "How's Friday?",
  "How is Saturday at 5?",
  "Hows 7 sound?",
  "my Friday is open",
  "I'm going to that bar Friday, come?",
  "I'm going to be at the bar at 8",
  "I'm grabbing coffee tomorrow, join?",
  "I'm getting us a table for 8",
  "every Friday is good for me",
  "Thank you, Friday at 8!",
  "Happy to do Friday",
  "Happy to, Friday at 8",
  "Thanks! Saturday at 5 it is",
  "good luck finding parking, see you Friday",
  "have a good one, see you tomorrow",
  "I got us a table Friday at 8",
  "I got tickets for Saturday, come with me",
  "I have tickets for Saturday",
  "como te va el viernes?",
  "como te viene el sábado?",
  "gracias! el viernes a las 8",
  "trabajo hasta las 6, el viernes a las 8 puedo",
  "voy a estar en el bar a las 8",
  "estoy pensando en el viernes a las 8",
  "siempre puedo los viernes",
  "كيف الجمعة معك؟",
  "مشغول السبت، الأحد؟",
  "دوامي يخلص ٥، نشوفك بعدها",
  "عندي حجز الجمعة الساعة ٨",
  "كل جمعة فاضي",
  "Friday works for me",
  "8 works",
  "yeah sounds good, 7pm?",
  "Perfect, Saturday it is",
  "wanna get tacos?",
  "we should hang out",
  "we should grab drinks sometime",
  "would love to see you",
  "can't wait to see you",
  "when are you free?",
  "what day suits you?",
  "let's do it",
  "let's meet",
  "let's do Thursday",
  "drinks tonight?",
  "fri 8pm?",
  "sat at 5?",
  "sunday brunch?",
  "Sunday? I'm free after 3",
  "ok 6 then?",
  "around 7 then?",
  "meet me at the park",
  "pick you up at 7",
  "see you Friday",
  "see you at 8",
  "I'd be up for that, Wednesday?",
  "coffee?",
  "coffee tomorrow",
  "Lunch on Monday is perfect",
  "I'm free Saturday",
  "I'm free this weekend",
  "Yes! I'd love to go",
  "I'd love that, when?",
  "come to my place",
  "Want to hang out this weekend?",
  "want to go for a walk?",
  "want to join me for a hike?",
  "let me take you to dinner",
  "let me take you out",
  "we could go to that museum",
  "shall we say Tuesday?",
  "I finish work at 6, drinks after?",
  "was hoping we could do Friday",
  "are you up for sushi?",
  "you down for a movie?",
  "you around tomorrow?",
  "does Friday work for you?",
  "would Friday work?",
  "Is Saturday ok?",
  "how does Thursday sound?",
  "Friday sounds good",
  "maybe we can meet next week",
  "quieres salir conmigo?",
  "salimos el viernes?",
  "tomamos algo?",
  "tomamos un café?",
  "vamos al cine el sábado",
  "vamos por un café",
  "sábado a las 5 perfecto",
  "nos vemos el viernes",
  "te parece bien el jueves?",
  "el jueves puedo",
  "puedo el sábado",
  "quedamos a las 8",
  "¿cenamos el viernes?",
  "¿cenamos?",
  "un café mañana?",
  "mañana por la tarde me va bien",
  "¿y si quedamos?",
  "¿cuándo te viene bien?",
  "a las 8 entonces",
  "perfecto, allí nos vemos",
  "claro que sí, el viernes entonces",
  "me gustaría verte",
  "¿vamos a tomar algo?",
  "¿te gustaría ir a cenar?",
  "¿una cerveza?",
  "nos tomamos un café?",
  "te paso a buscar a las 9",
  "¿tienes planes el sábado?",
  "نتقابل بكرة؟",
  "يلا نطلع الجمعة",
  "خلنا نتقابل",
  "الساعة ٨ تمام",
  "السبت مناسب لي",
  "يوم الخميس زين",
  "تعالي نشرب قهوة",
  "وش رايك بقهوة؟",
  "شو رأيك نتعشى سوا؟",
  "بدك نشرب قهوة؟",
  "ممكن أشوفك؟",
  "ممكن نتقابل يوم الجمعة",
  "أنا فاضي بكرة",
  "متى تفضين؟",
  "متى نلتقي؟",
  "وين نتقابل؟",
  "هستناك الساعة ٧",
  "هشوفك بكرة",
  "حشوفك بكرة",
  "رح شوفك بكرا",
  "راح أشوفك الجمعة",
  "بكرة الساعة خمسة",
  "عايز أقابلك",
  "نفسي أقابلك",
  "أحب أقابلك",
  "تحب نخرج؟",
  "أكيد، بكرة",
  "هل يناسبك يوم الأحد؟",
  "قهوة بكرة؟",
  "للجمعة إن شاء الله",
  "موعدنا السبت",
  "دعنا نلتقي",
  "أود أن ألتقي بك",
  "عزمتك على عشاء",
  "اعزمك على قهوة",
  "تجين معي السينما؟",
  "يالله نتقابل",
  "أبي أشوفك",
  "ودي أشوفك",
];

/** Everyday replies, many naming a day, a time or a drink. */
const ORDINARY = [
  "بتفرج على مسلسل الليلة، عندك اقتراح؟",
  "watching a show tonight, any suggestions?",
  "viendo una serie esta noche, ¿alguna idea?",
  "el sábado voy a ver a mi familia",
  "busy day tomorrow, you?",
  "ugh monday tomorrow",
  "going to the beach Saturday with friends!",
  "can't wait for Friday haha",
  "I see you love coffee",
  "I had a long day",
  "Good morning! how did you sleep?",
  "I'll tell you tomorrow haha",
  "I'm there every Friday lol",
  "not yet, what about you?",
  "how about you?",
  "what about your family?",
  "I'm in Dubai, you?",
  "I'm in marketing",
  "I'd love to know more about you",
  "I'd love to get to know you",
  "I'd love to visit Italy one day",
  "let me guess, you're a cat person",
  "Can I ask what you do?",
  "where do you live?",
  "haha sure, tell me",
  "I can see that",
  "it was good to see my friends on Friday",
  "sleep well, talk tomorrow",
  "el café me despierta jaja",
  "¿cómo estás?",
  "estoy bien, ¿y tú?",
  "me encantaría viajar a Japón algún día",
  "¿qué haces en tu tiempo libre?",
  "¿qué te gusta hacer en tu tiempo libre?",
  "quiero ir a Japón",
  "¿quieres saber un secreto?",
  "خلينا نتعرف أكثر",
  "يلا قولي لي",
  "تصبحين على خير",
  "أنا ما أشرب قهوة كثير",
  "كم عمرك؟ أنا ٢٨",
  "عمري ٢٨ من جدة",
  "نشوف 😂",
  "وين رحت الجمعة؟",
  "haha that's hilarious",
  "I love coffee",
  "Friday was so long",
  "my week was good, yours?",
  "I played football on Saturday",
  "I'm off to the gym, talk later",
  "What do you do for fun?",
  "Fridays are the best",
  "Monday blues haha",
  "Mondays are rough",
  "what do you usually do on Sundays?",
  "have a great weekend!",
  "how was your weekend?",
  "Did you do anything fun on Saturday?",
  "Do you work on Saturdays?",
  "I have an exam on Tuesday, wish me luck",
  "I had the best tacos on Friday",
  "what's your favorite coffee place?",
  "I like Italian food, you?",
  "where did you grow up?",
  "What kind of movies do you like?",
  "I got my dog two years ago, she's 3",
  "I'm 28",
  "I have 2 brothers",
  "sounds good to me haha, what music do you like?",
  "that sounds amazing! what else do you cook?",
  "I've been to Spain twice",
  "do you want kids someday?",
  "I want to travel to Japan someday",
  "yes I love hiking!",
  "are you a coffee or wine person?",
  "what's the best concert you've been to?",
  "Sunday mornings are for pancakes",
  "I watched that movie on Friday, so good",
  "I usually finish at 5",
  "my flight is on Monday",
  "I'm flying to Rome tomorrow, so excited",
  "what are you up to today?",
  "I'm so tired today haha",
  "what do you do?",
  "I make great pasta, what's your go to dish?",
  "let's see if you can guess",
  "I can cook a bit",
  "I can speak three languages",
  "do you have any pets?",
  "where do you want to go next?",
  "I'm in love with that song",
  "are you in school or working?",
  "are you free spirited?",
  "I'm down bad for sushi haha",
  "when we were kids we went there every summer",
  "I'd love to hear more about that",
  "can you teach me that?",
  "el viernes salí con amigos",
  "los lunes son lo peor",
  "¿qué haces los domingos?",
  "¿qué tal tu finde?",
  "¿qué tal el finde?",
  "me gusta el café",
  "¿qué tipo de pelis te gustan?",
  "tengo examen el martes",
  "buen finde!",
  "buenos días!",
  "hoy estoy muerto de sueño jaja",
  "trabajo de lunes a viernes",
  "el sábado jugué al fútbol",
  "el viernes cené con mis padres",
  "¿a qué te dedicas?",
  "¿adónde quieres viajar?",
  "la semana pasada fui a un concierto",
  "¿trabajas mañana?",
  "vamos a ver jaja",
  "a mí también me gusta salir a caminar",
  "كيف كان أسبوعك؟",
  "وش تسوي في وقت فراغك؟",
  "أحب القهوة",
  "يوم الجمعة نمت طول اليوم هههه",
  "عندي امتحان الأحد",
  "شو بتشتغل؟",
  "كيف يومك؟",
  "من وين أنت؟",
  "أنا أحب السفر كثير",
  "وش آخر فيلم شفته؟",
  "السبت لعبت كورة",
  "الخميس سافرت دبي",
  "تمام الحمد لله، وأنت؟",
  "أنا في البيت اليوم",
  "حلو! وش تحبين تطبخين؟",
  "شو أكثر شي بتحبه؟",
  "ليش لا هههه",
  "بكرة عندي دوام",
  "الويكند كان حلو",
];

const me = (content: string) => ({ role: "me" as const, content });
const them = (content: string) => ({ role: "them" as const, content });
const SMALL_TALK = "haha same, what do you do?";

describe("setsPlan", () => {
  it.each([...MEETING, ...phrases.meeting])("a meeting: %s", (text) => {
    expect(setsPlan(text)).toBe(true);
  });

  it.each([...ORDINARY, ...phrases.ordinary])("not a meeting: %s", (text) => {
    expect(setsPlan(text)).toBe(false);
  });

  // [what they wrote, our reply, waits for the user]
  it.each([
    ["busy day tomorrow, you?", SMALL_TALK, false],
    ["I finish on Monday the 4th, new job on Tuesday", SMALL_TALK, false],
    ["Tuesday is laundry day", SMALL_TALK, false],
    ["بكرة يوم طويل", SMALL_TALK, false],
    ["mañana toca limpiar", SMALL_TALK, false],
    ["drink Friday?", SMALL_TALK, true],
    ["wanna meet?", SMALL_TALK, true],
    ["نتقابل بكرة؟", SMALL_TALK, true],
    // Only names a day: a yes to it may still be a yes to meeting.
    ["Friday, I think", "perfect!", true],
    ["Friday, I think", "can't wait", true],
    ["Friday, I think", "haha", true],
    ["Friday, I think", "where should I park the car?", true],
    ["Friday, I think", SMALL_TALK, false],
    ["8 on friday", SMALL_TALK, true],
  ])("after %s, %s: waits %s", (theirs, text, waits) => {
    expect(planInChat({ messages: [me("hi"), them(theirs)] }, text)).toBe(
      waits,
    );
  });

  const talk = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      i % 2 ? me("haha same") : them("lol what do you do?"),
    );

  it.each([
    ["the match", them("dinner Friday?")],
    ["the user", me("dinner Friday?")],
  ])("holds every reply once %s raised a meeting", (_, raised) => {
    for (const text of ["I love jazz too", "maybe 8?", "haha"])
      expect(planInChat({ messages: [raised, me("sure!")] }, text)).toBe(true);
    // Filler can't push it out; far enough back, it is over.
    const later = (n: number) => ({ messages: [raised, ...talk(n)] });
    expect(planInChat(later(29), "I love jazz too")).toBe(true);
    expect(planInChat(later(30), "I love jazz too")).toBe(false);
  });

  it("holds until the planned time, then only for a new meeting", () => {
    const when = "2026-12-20T20:00:00.000Z";
    const at = Date.parse(when);
    const date = { stage: "confirmed" as const, at: 0, when };
    const before = {
      ...them("dinner Friday?"),
      sentAt: "2026-12-18T10:00:00.000Z",
    };
    const after = { ...them("that was fun"), sentAt: "2026-12-21T10:00:00Z" };
    const text = "haha yes, so much fun";
    // Upcoming: waits even when the invitation is far back.
    expect(planInChat({ messages: talk(40), date }, text, at - 1)).toBe(true);
    const messages = [before, after];
    expect(planInChat({ messages, date }, text, at - 1)).toBe(true);
    expect(planInChat({ messages, date }, text, at + 1)).toBe(false);
    const again = { ...them("dinner again?"), sentAt: "2026-12-21T11:00:00Z" };
    expect(
      planInChat({ messages: [...messages, again], date }, text, at + 1),
    ).toBe(true);
  });

  it("cuts a very long text, and waits because the rest is unread", () => {
    const long = "ﷺ".repeat(5000);
    const messages = Array.from({ length: 30 }, () => them(long));
    planInChat({ messages }, "hi");
    const start = performance.now();
    expect(planInChat({ messages }, "I love jazz too")).toBe(true);
    expect(performance.now() - start).toBeLessThan(100);
    expect(setsPlan("ha ".repeat(1000))).toBe(true);
  });

  it("stays fast on a chat full of long messages", () => {
    const worst = ["the way we could be a ", "يوم و ", "a", "un una el la "];
    const messages = Array.from({ length: 30 }, (_, i) =>
      them(worst[i % 4]!.repeat(999).slice(0, 999)),
    );
    const start = performance.now();
    planInChat({ messages }, "I love jazz too");
    expect(performance.now() - start).toBeLessThan(500);
  });
});
