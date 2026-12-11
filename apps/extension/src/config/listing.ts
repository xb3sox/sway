/**
 * Store listing name and summary per locale. Chrome and Edge take both from
 * the manifest, so wxt.config.ts writes them to `_locales` (default `en`).
 * The long descriptions are pasted in the dashboards (STORE.md).
 */
interface Listing {
  /** After "<product name>: ". Manifest name ≤ 75 chars in all. */
  name: string;
  /** The store summary (manifest description), ≤ 132 chars. */
  short: string;
}

export const LISTING = {
  en: {
    name: "AI dating assistant",
    short:
      "Sort your Tinder chats, get replies in your voice, and plan real dates. Local-first and private by design.",
  },
  es: {
    name: "asistente de citas con IA",
    short:
      "Ordena tus chats de Tinder, recibe respuestas con tu estilo y planea citas reales. Local y privado por diseño.",
  },
  ar: {
    name: "مساعد مواعدة بالذكاء الاصطناعي",
    short:
      "رتّب محادثاتك على Tinder، واحصل على ردود بأسلوبك، وخطّط لمواعيد حقيقية. محلي أولًا وخاص بطبيعته.",
  },
} as const satisfies Record<string, Listing>;

interface MessagesFile {
  relativeDest: string;
  contents: string;
}

/** One `_locales/<locale>/messages.json` per listing locale. */
export const localeMessages = (product: string): MessagesFile[] =>
  Object.entries(LISTING).map(([locale, { name, short }]) => ({
    relativeDest: `_locales/${locale}/messages.json`,
    contents: JSON.stringify(
      {
        extName: { message: `${product}: ${name}` },
        extDescription: { message: short },
      },
      null,
      2,
    ),
  }));
