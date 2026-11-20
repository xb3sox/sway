import { storage } from "./storage";

/** Tiny locale-aware strings — en + ar, mirroring the user's setting. */

const STRINGS = {
  en: {
    "app.tagline": "Dating, with better direction.",
    "inbox.title": "Inbox",
    "inbox.filter.all": "All",
    "inbox.filter.needs_reply": "Needs reply",
    "inbox.filter.stale": "Revive",
    "inbox.filter.awaiting": "Waiting",
    "inbox.filter.flagged": "Flagged",
    "inbox.filter.dead": "Dead chat",
    "inbox.generateInsight": "Explain this match",
    "inbox.insightTitle": "About them",
    "inbox.draftReady": "Draft ready — copy and send",
    "inbox.generatingDraft": "Drafting your reply…",
    "inbox.unknownThread": "Not in SWAY yet — open this chat on tinder to sync it.",
    "today.status.title": "What SWAY did",
    "today.status.desc": "Triaged automatically — drafts appear on tinder above the chat box.",
    "today.draftsReady": "Drafts ready",
    "today.sendNote": "Drafts are copied to your clipboard — you always send them yourself.",
    "today.clearGoal": "Clear",
    "popup.pause": "Pause",
    "popup.resume": "Resume",
    "popup.noGoal": "Set a goal in the panel to activate the engine.",
    "popup.goalProgress": "{target} dates · {days} days left",
    "popup.needsReply": "Needs reply",
    "popup.draftsReady": "Drafts ready",
    "popup.revive": "Revive",
    "popup.flagged": "Flagged",
    "popup.swipeNote": "Auto-swipe: {swipes}/{cap} this session",
    "popup.openPanel": "Open SWAY",
    "popup.panelError": "Open the side panel from the toolbar",
    "settings.autoSendOn": "Auto-send is ON",
    "settings.autoSwipeStatus": "Auto-swipe",
    "composer.suggest": "Suggest a reply",
    "composer.generating": "Thinking…",
    "composer.noDraft": "SWAY is reading this chat — a draft will appear here.",
    "today.title": "Today",
    "today.goalTitle": "Your goal",
    "today.goalPlaceholder": "e.g. Find someone genuine and go on 2 dates",
    "today.targetDates": "Dates aimed for",
    "today.deadline": "By",
    "today.setGoal": "Set goal",
    "today.progress": "{done} of {target} dates · {days} days left",
    "today.noGoal": "Set a goal — SWAY will work toward it.",
    "today.replyTo": "Reply to {name}",
    "today.syncFirst": "Sync a conversation first — open it on tinder.com",
    "today.openTinder": "Open tinder.com",
    "chats.title": "Chats",
    "chats.empty": "Open a tinder conversation — SWAY syncs it automatically.",
    "chats.generate": "Generate suggestions",
    "chats.generating": "Thinking…",
    "chats.noSuggestions": "No suggestions yet — try again.",
    "chats.copy": "Copy",
    "chats.copied": "Copied — paste it in tinder.",
    "chats.memory": "Memory",
    "chats.memoryPlaceholder": "Something to remember about {name}…",
    "settings.title": "Settings",
    "settings.ai": "AI provider",
    "settings.ai.auto": "Auto (built-in → Ollama → cloud)",
    "settings.ai.builtin": "Edge/Chrome built-in AI",
    "settings.ai.ollama": "Ollama (local)",
    "settings.ai.openai": "OpenAI-compatible key",
    "settings.ollamaUrl": "Ollama URL",
    "settings.ollamaModel": "Ollama model",
    "settings.openaiBaseUrl": "Base URL",
    "settings.openaiKey": "API key",
    "settings.openaiModel": "Model",
    "settings.voice": "Your voice",
    "settings.voice.tone": "Tone",
    "settings.voice.formality": "Formality",
    "settings.voice.humor": "Humor",
    "settings.voice.emoji": "Emoji",
    "settings.boundaries": "Boundaries (one per line)",
    "settings.boundariesPlaceholder": "e.g. no late-night texting",
    "settings.autoSwipe": "Auto-swipe (experimental)",
    "settings.autoSwipeDesc":
      "Uses tinder's own shortcuts on the discovery stack, paced and capped. Off by default — automation may violate tinder's terms.",
    "settings.autoSend": "Auto-send replies",
    "settings.autoSendDesc":
      "Off by default. When on, SWAY sends generated replies itself — use with care.",
    "settings.language": "Language",
    "voice.tone.warm": "Warm",
    "voice.tone.playful": "Playful",
    "voice.tone.direct": "Direct",
    "voice.tone.thoughtful": "Thoughtful",
    "voice.formality.casual": "Casual",
    "voice.formality.balanced": "Balanced",
    "voice.formality.polished": "Polished",
    "voice.humor.light": "Light",
    "voice.humor.dry": "Dry",
    "voice.humor.goofy": "Goofy",
    "voice.emoji.never": "No emoji",
    "voice.emoji.occasional": "Occasional",
    "voice.emoji.often": "Often",
    "autoswipe.status.idle": "Standby — open tinder's discovery stack",
    "autoswipe.status.running": "Swiping…",
    "autoswipe.status.cap": "Session cap reached",
    "autoswipe.status.noProfiles": "No more profiles",
    "autoswipe.status.hidden": "Waiting — tab in background",
    "autoswipe.status.paused": "Paused",
  },
  ar: {
    "app.tagline": "المواعدة، باتجاه أفضل.",
    "inbox.title": "الصندوق",
    "inbox.filter.all": "الكل",
    "inbox.filter.needs_reply": "تحتاج ردًا",
    "inbox.filter.stale": "إعادة إشعال",
    "inbox.filter.awaiting": "بانتظارهم",
    "inbox.filter.flagged": "مشتبه بها",
    "inbox.filter.dead": "محادثة ميتة",
    "inbox.generateInsight": "اشرح هذا الماتش",
    "inbox.insightTitle": "عنهم",
    "inbox.draftReady": "الرد جاهز — انسخه وأرسله",
    "inbox.generatingDraft": "جارٍ صياغة ردك…",
    "inbox.unknownThread": "ليس في SWAY بعد — افتح هذه المحادثة على تيندر لمزامنتها.",
    "today.status.title": "ما فعله SWAY",
    "today.status.desc": "تم التصنيف تلقائيًا — تظهر الردود على تيندر فوق صندوق المحادثة.",
    "today.draftsReady": "ردود جاهزة",
    "today.sendNote": "تُنسخ الردود للحافظة — أنت من يرسلها دائمًا.",
    "today.clearGoal": "مسح",
    "popup.pause": "إيقاف",
    "popup.resume": "استئناف",
    "popup.noGoal": "حدّد هدفًا في اللوحة لتشغيل المحرك.",
    "popup.goalProgress": "{target} مواعيد · {days} يوم متبقٍ",
    "popup.needsReply": "تحتاج ردًا",
    "popup.draftsReady": "ردود جاهزة",
    "popup.revive": "إعادة إشعال",
    "popup.flagged": "مشتبه بها",
    "popup.swipeNote": "التمرير التلقائي: {swipes}/{cap} هذه الجلسة",
    "popup.openPanel": "افتح SWAY",
    "popup.panelError": "افتح اللوحة الجانبية من شريط الأدوات",
    "settings.autoSendOn": "الإرسال التلقائي مفعّل",
    "settings.autoSwipeStatus": "التمرير التلقائي",
    "composer.suggest": "اقترح ردًا",
    "composer.generating": "جارٍ التفكير…",
    "composer.noDraft": "SWAY يقرأ هذه المحادثة — سيظهر الرد هنا.",
    "today.title": "اليوم",
    "today.goalTitle": "هدفك",
    "today.goalPlaceholder": "مثال: أجد شخصًا صادقًا وأذهب في موعدين",
    "today.targetDates": "عدد المواعيد",
    "today.deadline": "حتى",
    "today.setGoal": "تعيين الهدف",
    "today.progress": "{done} من {target} مواعيد · {days} يوم متبقٍ",
    "today.noGoal": "حدّد هدفًا — وسيعمل SWAY لتحقيقه.",
    "today.replyTo": "رد على {name}",
    "today.syncFirst": "افتح محادثة على tinder.com ليتم مزامنتها",
    "today.openTinder": "افتح tinder.com",
    "chats.title": "المحادثات",
    "chats.empty": "افتح محادثة في تيندر — سيقوم SWAY بمزامنتها تلقائيًا.",
    "chats.generate": "اقترح ردودًا",
    "chats.generating": "جارٍ التفكير…",
    "chats.noSuggestions": "لا اقتراحات بعد — حاول مرة أخرى.",
    "chats.copy": "نسخ",
    "chats.copied": "تم النسخ — الصقها في تيندر.",
    "chats.memory": "الذاكرة",
    "chats.memoryPlaceholder": "شيء تذكره عن {name}…",
    "settings.title": "الإعدادات",
    "settings.ai": "مزوّد الذكاء الاصطناعي",
    "settings.ai.auto": "تلقائي (مدمج ← Ollama ← سحابي)",
    "settings.ai.builtin": "ذكاء المدمج في Edge/Chrome",
    "settings.ai.ollama": "Ollama (محلي)",
    "settings.ai.openai": "مفتاح متوافق مع OpenAI",
    "settings.ollamaUrl": "رابط Ollama",
    "settings.ollamaModel": "نموذج Ollama",
    "settings.openaiBaseUrl": "العنوان الأساسي",
    "settings.openaiKey": "مفتاح API",
    "settings.openaiModel": "النموذج",
    "settings.voice": "أسلوبك",
    "settings.voice.tone": "النبرة",
    "settings.voice.formality": "الرسمية",
    "settings.voice.humor": "المرح",
    "settings.voice.emoji": "الإيموجي",
    "settings.boundaries": "الحدود (سطر لكل واحدة)",
    "settings.boundariesPlaceholder": "مثال: لا رسائل ليلية",
    "settings.autoSwipe": "التمرير التلقائي (تجريبي)",
    "settings.autoSwipeDesc":
      "يستخدم اختصارات تيندر على مجموعة الاستكشاف، بوتيرة وحدود. معطّل افتراضيًا — قد تنتهك الأتمتة شروط تيندر.",
    "settings.autoSend": "إرسال الردود تلقائيًا",
    "settings.autoSendDesc":
      "معطّل افتراضيًا. عند التفعيل يرسل SWAY الردود بنفسه — استخدمه بحذر.",
    "settings.language": "اللغة",
    "voice.tone.warm": "ودود",
    "voice.tone.playful": "مرِح",
    "voice.tone.direct": "مباشر",
    "voice.tone.thoughtful": "متأمل",
    "voice.formality.casual": "غير رسمي",
    "voice.formality.balanced": "متوازن",
    "voice.formality.polished": "رسمي",
    "voice.humor.light": "خفيف",
    "voice.humor.dry": "جاف",
    "voice.humor.goofy": "مرح",
    "voice.emoji.never": "بدون إيموجي",
    "voice.emoji.occasional": "أحيانًا",
    "voice.emoji.often": "كثيرًا",
    "autoswipe.status.idle": "في وضع الاستعداد — افتح مجموعة الاستكشاف",
    "autoswipe.status.running": "جارٍ التمرير…",
    "autoswipe.status.cap": "تم بلوغ حد الجلسة",
    "autoswipe.status.noProfiles": "لا ملفات شخصية أخرى",
    "autoswipe.status.hidden": "بانتظار — التبويب في الخلفية",
    "autoswipe.status.paused": "متوقف مؤقتًا",
  },
} as const;

export type Locale = keyof typeof STRINGS;
export const LOCALES: Locale[] = ["en", "ar"];

export const getLocale = async (): Promise<Locale> => {
  const settings = await storage.getSettings();
  return settings.locale;
};

export const createT = async (): Promise<
  (key: keyof (typeof STRINGS)["en"], vars?: Record<string, string | number>) => string
> => {
  const locale = await getLocale();
  const dict = STRINGS[locale] ?? STRINGS.en;

  return (key, vars) => {
    const value = dict[key as keyof typeof dict] ?? STRINGS.en[key as keyof (typeof STRINGS)["en"]] ?? key;
    if (!vars) {
      return value;
    }
    return value.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ""));
  };
};

export const isRtl = (locale: Locale) => locale === "ar";

export const translatorFor =
  (locale: Locale) =>
  (
    key: keyof (typeof STRINGS)["en"],
    vars?: Record<string, string | number>,
  ): string => {
    const dict = STRINGS[locale] ?? STRINGS.en;
    const value = dict[key] ?? STRINGS.en[key] ?? String(key);
    if (!vars) {
      return value;
    }
    return value.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ""));
  };
