import { handle } from "@workspace/api/utils";

import { api } from "~/lib/api";
import { Message, sendMessage } from "~/lib/messaging";

import { detectFlags } from "./analyze";
import { dateReady, memoryPrompt } from "./learn";
import { storage } from "./storage";

import type { Conversation, Insight, Provider, Settings } from "./storage";

/**
 * AI chain: Ollama → OpenAI-compatible → Edge/Chrome built-in (strongest
 * configured model first; built-in is the free fallback). The user
 * picks "auto" (first that answers) or pins one provider. No canned
 * fallback: when nothing answers, chat() returns "" and callers show that
 * — a fake draft must never be stored or auto-sent.
 *
 * Where each provider runs:
 * - built-in (window.LanguageModel) exists only in windows — the side
 *   panel and the tinder content script — never in the service worker.
 * - network providers run in extension pages directly; content scripts
 *   proxy them through the background (tinder's page CORS/CSP would block
 *   the fetch, the background has the host permissions).
 */

export interface ChatOptions {
  system: string;
  prompt: string;
  temperature?: number;
  /** Ask for a JSON object (Ollama enforces it; others follow the prompt). */
  json?: boolean;
}

/** Network AI call proxied through the background (see `Message.AI_CHAT`). */
export interface AiChatRequest extends ChatOptions {
  provider: Exclude<Provider, "builtin">;
}

const isExtensionPage = () => location.protocol === "chrome-extension:";

/** Background proxy limits — chat() trims to fit (oldest context goes first). */
export const MAX_SYSTEM = 8_000;
export const MAX_PROMPT = 24_000;
/** Per-provider wait; covers a cold Ollama model load (~1 min on CPU). */
const AI_TIMEOUT = 120_000;

export const chat = async (input: ChatOptions): Promise<string> => {
  const options = {
    ...input,
    system: input.system.slice(0, MAX_SYSTEM),
    prompt: input.prompt.slice(-MAX_PROMPT),
  };
  const [settings, cloudAi] = await Promise.all([
    storage.getSettings(),
    storage.getCloudAi(),
  ]);
  const order: Provider[] =
    settings.aiProvider === "auto"
      ? // On-device first: fastest to answer, free, and nothing leaves the
        // browser. SWAY Cloud last, and only on a plan that includes it.
        ["builtin", "ollama", "openai", ...(cloudAi ? ["cloud" as const] : [])]
      : [settings.aiProvider];

  for (const provider of order) {
    try {
      const text =
        provider === "builtin"
          ? await runBuiltin(options)
          : isExtensionPage()
            ? await runNetwork(provider, options, settings)
            : await proxy({ provider, ...options });

      if (text.trim()) {
        void storage.setAiOk(true);
        return text.trim();
      }
      console.warn(`[sway] ${provider} answered empty`);
    } catch (error) {
      console.warn(`[sway] ${provider} unavailable`, error);
    }
  }

  void storage.setAiOk(false);
  return "";
};

interface VisionModelApi {
  create: (options: { expectedInputs: Array<{ type: "image" }> }) => Promise<{
    prompt: (
      input: Array<{
        role: "user";
        content: Array<
          { type: "text"; value: string } | { type: "image"; value: Blob }
        >;
      }>,
    ) => Promise<string>;
    destroy: () => void;
  }>;
}

interface LanguageModelApi {
  availability: () => Promise<string>;
  create: (options: {
    initialPrompts: Array<{ role: "system"; content: string }>;
    temperature?: number;
    topK?: number;
  }) => Promise<{
    prompt: (text: string) => Promise<string>;
    destroy: () => void;
  }>;
}

/** One fresh session per call — a shared session would leak context between threads. */
async function runBuiltin(options: ChatOptions): Promise<string> {
  const lm = (globalThis as { LanguageModel?: LanguageModelApi }).LanguageModel;

  const availability = await lm?.availability();

  // "downloadable"/"downloading": create() fetches the model (first use only,
  // needs a user click — the panel's Test button). Background loops skip it.
  if (
    !lm ||
    availability === "unavailable" ||
    (availability !== "available" && !isExtensionPage())
  ) {
    throw new Error(`built-in AI ${availability ?? "missing"}`);
  }

  const session = await lm.create({
    initialPrompts: [{ role: "system", content: options.system }],
  });

  try {
    // On-device prompt has no timeout of its own and can hang; never wait forever.
    return await Promise.race([
      session.prompt(options.prompt),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("built-in AI timeout")), AI_TIMEOUT),
      ),
    ]);
  } finally {
    session.destroy();
  }
}

function proxy(request: AiChatRequest): Promise<string> {
  return sendMessage(Message.AI_CHAT, request);
}

/** Ollama / OpenAI-compatible call. Runs in the background or an extension page. */
export async function runNetwork(
  provider: Exclude<Provider, "builtin">,
  options: ChatOptions,
  settings: Settings,
): Promise<string> {
  const messages = [
    { role: "system", content: options.system },
    { role: "user", content: options.prompt },
  ];
  const temperature = options.temperature ?? 0.8;

  if (provider === "cloud") {
    const { text } = await handle(api.sway.draft.$post)({
      json: { system: options.system, prompt: options.prompt, temperature },
    });
    return text;
  }

  if (provider === "ollama") {
    const model = await ollamaModel(settings);
    const data = await postJson<{ message?: { content?: string } }>(
      `${settings.ollamaUrl}/api/chat`,
      {},
      // keep_alive: the model stays loaded between drafts (a cold load takes ~1 min).
      {
        model,
        messages,
        stream: false,
        keep_alive: "30m",
        options: { temperature },
        ...(options.json ? { format: "json" } : {}),
      },
    );
    return data.message?.content ?? "";
  }

  if (!settings.openaiKey) {
    throw new Error("no openai key");
  }

  const data = await postJson<{
    choices?: Array<{ message?: { content?: string } }>;
  }>(
    `${settings.openaiBaseUrl}/chat/completions`,
    { Authorization: `Bearer ${settings.openaiKey}` },
    { model: settings.openaiModel, messages, temperature },
  );
  return data.choices?.[0]?.message?.content ?? "";
}

/**
 * The configured Ollama model if installed; otherwise the first installed
 * chat model (embedding models skipped), saved so the user never types it.
 */
async function ollamaModel(settings: Settings): Promise<string> {
  const response = await fetch(`${settings.ollamaUrl}/api/tags`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`ollama ${response.status}`);

  const names =
    (
      (await response.json()) as { models?: Array<{ name: string }> }
    ).models?.map((m) => m.name) ?? [];
  if (names.includes(settings.ollamaModel)) return settings.ollamaModel;

  const pick = pickChatModel(names);
  if (!pick) throw new Error("ollama: no chat model installed");
  await storage.setSettings({ ollamaModel: pick });
  return pick;
}

/** Prefers instruct models, never embeddings. */
/** Installed Ollama models that accept images (by family name). */
export const pickVisionModel = (names: string[]) =>
  names.find((n) =>
    /vl\b|llava|vision|qwen3\.5|gemma3|moondream|minicpm-v/i.test(n),
  );

const PHOTO_PROMPT =
  "In under 10 words, name the place, activity, pet or object in this photo. Never describe the person. If it's only a person (selfie, portrait, posing), answer NONE.";

/** About the person, not the scene: openers must never comment on looks. */
const LOOKS =
  /\b(none|person|people|woman|women|man|men|girl|guy|lady|selfie|portrait|pos(e|es|ing)|wear(s|ing)?|hair|dreadlocks|face|body|smil(e|es|ing)|beautiful|pretty|cute|bed|bedroom|sex\w*|fuck\w*|nude|naked|bikini|lingerie|shirtless)\b/i;

/** The model's photo answer as a note, or "" when it's about looks, sexual,
 * or too thin to build an opener on (under 3 words). */
export const photoNoteOf = (text: string) =>
  LOOKS.test(text) || text.trim().split(/\s+/).length < 3 ? "" : humanize(text);

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () =>
      resolve((reader.result as string).split(",")[1] ?? ""),
    );
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(blob);
  });

/**
 * A short, looks-free note on a match's main photo, for openers (opt-in).
 * Panel only (it has the photo CDN permission). "" when no AI can see images.
 */
export const describePhoto = async (url: string): Promise<string> => {
  if (!isExtensionPage()) return "";
  const settings = await storage.getSettings();
  const allow = (p: Provider) =>
    settings.aiProvider === "auto" || settings.aiProvider === p;
  let blob: Blob;
  try {
    blob = await (
      await fetch(url, { signal: AbortSignal.timeout(10_000) })
    ).blob();
  } catch {
    return "";
  }

  const lm = (globalThis as { LanguageModel?: VisionModelApi }).LanguageModel;
  if (allow("builtin") && lm) {
    try {
      const session = await lm.create({ expectedInputs: [{ type: "image" }] });
      try {
        const text = await session.prompt([
          {
            role: "user",
            content: [
              { type: "text", value: PHOTO_PROMPT },
              { type: "image", value: blob },
            ],
          },
        ]);
        if (text.trim()) return photoNoteOf(text);
      } finally {
        session.destroy();
      }
    } catch {
      // This device's built-in model can't see images: try the next one.
    }
  }

  const image = await toBase64(blob);
  if (allow("ollama")) {
    try {
      const tags = (await (
        await fetch(`${settings.ollamaUrl}/api/tags`, {
          signal: AbortSignal.timeout(5000),
        })
      ).json()) as { models?: Array<{ name: string }> };
      const model = pickVisionModel(tags.models?.map((m) => m.name) ?? []);
      if (model) {
        const data = await postJson<{ message?: { content?: string } }>(
          `${settings.ollamaUrl}/api/chat`,
          {},
          {
            model,
            stream: false,
            keep_alive: "30m",
            // Thinking models (qwen3.5) spend the whole answer thinking: off.
            think: false,
            messages: [
              { role: "user", content: PHOTO_PROMPT, images: [image] },
            ],
          },
        );
        if (data.message?.content?.trim())
          return photoNoteOf(data.message.content);
      }
    } catch {
      // Ollama down or no vision model.
    }
  }

  if (allow("openai") && settings.openaiKey) {
    try {
      const data = await postJson<{
        choices?: Array<{ message?: { content?: string } }>;
      }>(
        `${settings.openaiBaseUrl}/chat/completions`,
        { Authorization: `Bearer ${settings.openaiKey}` },
        {
          model: settings.openaiModel,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: PHOTO_PROMPT },
                {
                  type: "image_url",
                  image_url: { url: `data:${blob.type};base64,${image}` },
                },
              ],
            },
          ],
        },
      );
      const text = data.choices?.[0]?.message?.content ?? "";
      if (text.trim()) return photoNoteOf(text);
    } catch {
      // Model can't take images.
    }
  }
  return "";
};

const PHOTO_BUDGET = 8000;
const describing = new Map<string, Promise<string>>();

/** Describes a match's photo once (in-flight calls shared) and caches the note. */
const notePhoto = (matchId: string, url: string) => {
  let job = describing.get(matchId);
  if (!job) {
    job = describePhoto(url).then(async (photoNote) => {
      if (photoNote)
        await storage.updateConversation(matchId, (x) => ({ ...x, photoNote }));
      return photoNote; // "" stays cached: no retry this session (vision is slow)
    });
    describing.set(matchId, job);
  }
  return job;
};

let prefetching = false;
/** Opt-in: describes the newest matches' photos in the background (one at a
 * time, only the 5 newest), so their first opener already knows the photo. */
export const prefetchPhotoNotes = async (matches: Conversation[]) => {
  if (prefetching || !(await storage.getSettings()).usePhotos) return;
  prefetching = true;
  try {
    for (const c of matches
      .filter((x) => x.photo)
      .slice(0, 5)
      .filter((x) => !x.photoNote))
      await notePhoto(c.matchId, c.photo!);
  } finally {
    prefetching = false;
  }
};

/** A draft SWAY must not show: AI words, looks, made-up photos, off-app. */
export const isSlop = (text: string) =>
  [
    // Reads like AI.
    /\b(delve|vibes?|journey|resonates?|genuinely|absolutely|certainly|i'?d love to|hey there|i hope)\b/i,
    // Comments on looks (never).
    /\b(you look|you'?re (so )?(pretty|beautiful|cute|hot|gorgeous|stunning|sexy)|your (smile|eyes|body|face|lips)|gorgeous|sexy|stunning)\b/i,
    // Made-up media: small models invent photos and videos they never saw.
    /\b((saw|seen|watched) (your|the|a|that) [\w ]{0,20}(photo|pic|pics|video|post)|(photo|pic|video) you posted|(saw|seen) you (posted|shared)|(share|sharing|send|sent) (you )?(this|a) [\w ]{0,15}(photo|pic))\b/i,
    // Off Tinder.
    /\b(call|text) me\b/i,
  ].some((r) => r.test(text));

/** AI-sounding words slip past the prompt on small models: one more try,
 * then nothing rather than a draft that reads like AI. */
export const withoutSlop = async (ask: () => Promise<string>) => {
  const first = await ask();
  if (!isSlop(first)) return first;
  console.warn("[sway] slop draft, retrying:", first);
  const second = await ask();
  return isSlop(second) ? "" : second;
};

export const pickChatModel = (names: string[]) => {
  const chat = names.filter((n) => !/embed/i.test(n));
  return chat.find((n) => /instruct/i.test(n)) ?? chat[0];
};

async function postJson<T>(
  url: string,
  headers: Record<string, string>,
  body: unknown,
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(AI_TIMEOUT),
  });

  if (!response.ok) {
    throw new Error(`${new URL(url).host} ${response.status}`);
  }

  return (await response.json()) as T;
}

/**
 * Shared preamble: who the user is (imported profile), how they write
 * (learned from their sent messages), what worked, and hard boundaries.
 */
const TONE = {
  confident: "confident and smooth",
  friendly: "friendly and casual",
  witty: "witty and playful",
  respectful: "respectful and balanced",
} as const;

const INTENT = {
  casual: "something casual",
  serious: "a serious relationship",
  open: "open to see where it goes",
} as const;

const voiceSystem = async (extra: string): Promise<string> => {
  const [{ tone, intent, boundaries, locale }, profile, conversations, stats] =
    await Promise.all([
      storage.getSettings(),
      storage.getProfile(),
      storage.getConversations(),
      storage.getStats(),
    ]);

  return [
    "You are SWAY, a dating companion helping the user in a real conversation.",
    "Never be manipulative, never claim to know what the other person feels. Sound human, never like a bot.",
    // Anti-slop: what makes a draft read like AI instead of a real text.
    "Write like a real person texting: short (under 25 words), casual, contractions, lowercase is fine. At most one emoji. No dashes, no semicolons, no hashtags, no exclamation stacking. Never use: delve, vibe, journey, resonate, genuinely, absolutely, certainly, I'd love to, connect, 'hey there', 'I hope'.",
    profile
      ? // Bio stays out: small models quote it verbatim into openers.
        `Background on the user (never quote it): looking for ${profile.lookingFor || "something real"}; interests: ${profile.interests.join(", ") || "n/a"}.`
      : "",
    `The user is looking for: ${INTENT[intent] ?? INTENT.open}.`,
    tone === "mine"
      ? "Write exactly like the user's own examples below (length, emoji, language)."
      : `Tone: ${TONE[tone] ?? "warm"}.`,
    memoryPrompt(conversations),
    stats.disliked.length
      ? `The user rejected these drafts — don't write like this:\n${stats.disliked.map((d) => `- ${d}`).join("\n")}`
      : "",
    locale === "ar"
      ? "Write in Arabic, in the same dialect the match uses (e.g. Gulf), natural and short."
      : "Reply in the language and dialect of the conversation (English, Arabic or mixed).",
    boundaries.length > 0
      ? `Hard boundaries that must be respected: ${boundaries.join("; ")}.`
      : "",
    extra,
  ]
    .filter(Boolean)
    .join("\n");
};

const transcript = (c: Conversation, last: number) =>
  c.messages
    .slice(-last)
    .map((m) => `${m.role === "me" ? "User" : c.name}: ${m.content}`)
    .join("\n");

/** First line, without the quotes or "User:" prefix models like to add. */
const cleanLine = (raw: string) =>
  humanize(
    (raw.trim().split("\n")[0] ?? "")
      .replace(/^(user|me)\s*:\s*/i, "")
      .replace(/^["“«]|["”»]$/g, ""),
  );

const EMOJI = /\p{Extended_Pictographic}/u;

/** Strips AI tells no texter types: dashes, curly quotes, "!!", emoji runs. */
export const humanize = (text: string) => {
  let emoji = 0;
  // Array.from splits by code point, so an emoji stays one character.
  return Array.from(
    text
      .replace(/\s*[—–]\s*|\s+-\s+/g, ", ")
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/!{2,}/g, "!"),
  )
    .filter((ch) => !EMOJI.test(ch) || ++emoji <= 1)
    .join("")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/,\s*,/g, ",")
    .replace(/\s{2,}/g, " ")
    .trim();
};

export type DraftMode = "auto" | "date";

/**
 * The next message in the user's voice. New matches get an opener, quiet
 * threads a revival, warm threads (or mode "date") a concrete date
 * proposal, everything else a reply. Per-match facts come from the insight.
 */
export const draftFor = async (
  thread: Conversation,
  mode: DraftMode = "auto",
  /** A plan the user picked (e.g. "coffee at Bateel, Sat 4 PM"). */
  plan?: string,
): Promise<{ text: string; kind?: "date" }> => {
  let c = thread;
  // Opt-in: an opener may mention what their photo shows (described once, cached).
  if (
    !c.messages.length &&
    c.photo &&
    !c.photoNote &&
    (await storage.getSettings()).usePhotos
  ) {
    // Vision is slow on local models (~20s warm): never hold the draft for it.
    // A late note is still cached, so the next draft of this opener uses it.
    const photoNote = await Promise.race([
      notePhoto(c.matchId, c.photo),
      new Promise<string>((r) => setTimeout(r, PHOTO_BUDGET, "")),
    ]);
    if (photoNote) c = { ...c, photoNote };
  }
  const proposeDate =
    mode === "date" || (c.triage?.category === "needs_reply" && dateReady(c));
  const task =
    c.messages.length === 0
      ? `Draft ONE short, specific opener to ${c.name}, a new match. No generic "hey".`
      : proposeDate
        ? `Draft ONE short message to ${c.name} that answers their last message and suggests meeting: ${plan ? `invite them to ${plan}, and ask if that works` : `one concrete, simple plan${c.insight?.dateIdeas.length ? ` (ideas: ${c.insight.dateIdeas.join("; ")})` : ""} and ask which day suits them this week`}. Public place, low pressure.`
        : c.triage?.category === "stale"
          ? `Draft ONE short, warm message to revive a quiet chat with ${c.name}. Reference something from the earlier chat. No guilt-tripping.`
          : `Draft ONE short reply (1-2 sentences) to ${c.name}. Ask something that keeps the conversation going.`;
  const facts = [
    c.insight
      ? `What you know about ${c.name}: ${c.insight.summary} Interests: ${c.insight.interests.join(", ")}.`
      : "",
    c.photoNote && !c.messages.length
      ? `Their main photo shows: ${c.photoNote}. Open with one specific, curious question about that (not a generic "how's it going"); never comment on their looks.`
      : "",
  ].join(" ");

  const ask = async () =>
    cleanLine(
      await chat({
        system: await voiceSystem(
          `${facts}\n${task} Use plain, everyday words like a real text message — no poetic metaphors. Never ask for or share phone numbers, WhatsApp, Telegram, Snapchat, Instagram or other apps; keep the chat on Tinder. Output only the message text — no quotes, no explanation.`,
        ),
        // The last message is restated so small on-device models stay on topic.
        prompt:
          c.messages.length === 0
            ? `Their name: ${c.name}${
                c.photoNote
                  ? `\nTheir main photo shows: ${c.photoNote}\nReact to it like a friend would, then ask one easy question about it. Don't say "photo", "picture" or "I see". Example, for "hiking a mountain trail": "ok that trail looks unreal, where was that?"`
                  : ""
              }`
            : `Conversation so far (oldest first):\n${transcript(c, 12)}\n\nTheir last message: "${c.messages.findLast((m) => m.role === "them")?.content ?? ""}"\nDraft the user's next message. Keep the chat on Tinder: no phone numbers or other apps.`,
        temperature: 0.8,
      }),
    );

  const text = await withoutSlop(ask);
  // Hard guard: small models sometimes take the bait ("text me on WhatsApp").
  // An off-app or risky draft is dropped, never shown or sent.
  const risky = detectFlags(text);
  if (risky.length) console.warn("[sway] draft dropped:", risky, text);
  else if (!text) console.warn("[sway] no usable draft for", c.name);
  return {
    text: risky.length ? "" : text,
    kind: proposeDate && c.messages.length > 0 ? "date" : undefined,
  };
};

const asObject = <T>(raw: string): T | null => {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");

  try {
    return JSON.parse(
      start >= 0 && end > start ? raw.slice(start, end + 1) : raw,
    ) as T;
  } catch {
    return null;
  }
};

const strings = (value: unknown, max: number): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string").slice(0, max)
    : [];

export type InsightResult =
  | { insight: Insight }
  | { error: "noAi" | "unreadable" };

/** Memory notes are data, not a text message: no voice or texting rules here. */
const insightSystem = (locale: Settings["locale"]) =>
  [
    "You take short memory notes about a dating match from a chat, so the user remembers who they are.",
    "Return ONLY one JSON object, no other text, with keys:",
    "summary (1-2 sentences about who they are), interests (array of concrete interests they mentioned), vibe (2-4 words about their energy), dateIdeas (2-3 simple date ideas that fit them), redFlags (array: scam patterns, inconsistency, pushiness; [] if none).",
    "Use only facts from the messages, never invent. With few messages, keep it short and leave arrays empty.",
    `Write the values in ${locale === "ar" ? "Arabic" : "English"}.`,
  ].join("\n");

const toInsight = (raw: string, messages: number): Insight | null => {
  const parsed = asObject<Record<string, unknown>>(raw);
  if (typeof parsed?.summary !== "string" || !parsed.summary.trim())
    return null;
  return {
    summary: parsed.summary.trim(),
    interests: strings(parsed.interests, 8),
    vibe: typeof parsed.vibe === "string" ? parsed.vibe : "",
    dateIdeas: strings(parsed.dateIdeas, 3),
    redFlags: strings(parsed.redFlags, 5),
    messages,
    at: Date.now(),
  };
};

/**
 * Memory notes on a match from the conversation (works from their first
 * message). One retry on an unreadable answer; "noAi" only when no
 * provider answered at all.
 */
export const generateInsight = async (
  c: Conversation,
): Promise<InsightResult> => {
  const { locale } = await storage.getSettings();
  const ask = (strict: boolean) =>
    chat({
      system: insightSystem(locale),
      prompt: `Their name: ${c.name}\nThe conversation so far (oldest first):\n${transcript(c, 60)}${
        strict ? '\n\nAnswer with the JSON object only, starting with "{".' : ""
      }`,
      temperature: strict ? 0.1 : 0.3,
      json: true,
    });

  let raw = await ask(false);
  if (!raw) return { error: "noAi" };
  let insight = toInsight(raw, c.messages.length);
  if (!insight) {
    console.warn("[sway] unreadable memory notes, retrying:", raw);
    raw = await ask(true);
    insight = raw ? toInsight(raw, c.messages.length) : null;
  }
  return insight ? { insight } : { error: raw ? "unreadable" : "noAi" };
};
