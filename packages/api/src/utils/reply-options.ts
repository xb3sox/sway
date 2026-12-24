/** The start of the list, and one whole string in it (never a cut-off one). */
const LIST = /^\s*\[|"options"\s*:\s*\[/;
const ITEM = /\s*("(?:[^"\\]|\\.)*")\s*(?:,|\]|$)/y;

/** A text message ends like one; an answer cut off in the middle doesn't. */
const FINISHED = /(?:[.!?؟…)"”»]|\p{Extended_Pictographic}\uFE0F?)$/u;
/** The AI talking to the user, not a message to send. */
const NOT_A_REPLY =
  /^[\p{L}\d ]{1,20}:|^(?:sure|certainly|of course|here(?: are|'s| is| you)|i(?:'m| am) (?:sorry|unable|not able)|sorry|(?:i )?(?:can't|cannot|can not|won't)|as an|claro|por supuesto|aquí|lo siento|no puedo|como (?:una )?ia|بالتأكيد|بالطبع|إليك|اليك|آسف|عذرا|لا (?:أستطيع|يمكنني)|كنموذج)(?!\p{L})/iu;
const ARABIC_MARKS = /[\u064B-\u0652]/g;
const MAX_REPLY = 300;

const parse = (json: string): unknown => {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
};

const texts = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string" && !!v.trim())
    : [];

/**
 * The replies in an AI's answer to "give me options", which should be
 * `{"options": [...]}`. From a broken or cut-off list, the whole ones; from
 * plain text, a single finished message. Anything else is none. The panel
 * shows by it and the server counts by it, so they never disagree.
 */
export const readReplyOptions = (raw: string): string[] => {
  const body = raw.trim().replace(/^```\w*\s*|\s*```$/g, "");
  const parsed = parse(
    body.slice(Math.max(0, body.indexOf("{")), body.lastIndexOf("}") + 1),
  );
  if (typeof parsed === "object" && parsed !== null)
    return "options" in parsed ? texts(parsed.options) : [];

  const list = LIST.exec(body);
  if (list) {
    const found: unknown[] = [];
    ITEM.lastIndex = list.index + list[0].length;
    for (let item = ITEM.exec(body); item; item = ITEM.exec(body))
      found.push(parse(item[1] ?? ""));
    return texts(found);
  }

  const isReply =
    body.length <= MAX_REPLY &&
    !/[\n{}[\]]/.test(body) &&
    FINISHED.test(body) &&
    !NOT_A_REPLY.test(body.replace(/’/g, "'").replace(ARABIC_MARKS, ""));
  return isReply ? [body] : [];
};
