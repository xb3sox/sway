/**
 * The start of the list, and one whole string in it: never a cut-off one, nor
 * one that a stray quote ends early.
 */
const LIST = /^\s*\[|"options"\s*:\s*\[/;
const ITEM = /\s*("(?:[^"\\]|\\.)*")\s*(?:,(?=\s*(?:["\]]|$))|\]|$)/y;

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
 * `{"options": [...]}`. From a broken or cut-off list, the whole ones. Plain
 * text is none: it can be a refusal. The panel shows by it and the server
 * counts by it, so they never disagree.
 */
export const readReplyOptions = (raw: string): string[] => {
  const body = raw.trim().replace(/^```\w*\s*|\s*```$/g, "");
  const parsed = parse(
    body.slice(Math.max(0, body.indexOf("{")), body.lastIndexOf("}") + 1),
  );
  if (typeof parsed === "object" && parsed !== null)
    return "options" in parsed ? texts(parsed.options) : [];

  const list = LIST.exec(body);
  if (!list) return [];
  const found: unknown[] = [];
  ITEM.lastIndex = list.index + list[0].length;
  for (let item = ITEM.exec(body); item; item = ITEM.exec(body))
    found.push(parse(item[1] ?? ""));
  return texts(found);
};
