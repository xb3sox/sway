/**
 * Deterministic, always-available fallback engines — one per AI task.
 *
 * These are honest rule-based implementations, never presented as model
 * output. They keep every feature usable with zero providers configured and
 * guarantee the product degrades gracefully when a model is unreachable.
 */

import * as z from "zod";

import { Engine } from "./provider";
import {
  analyzeProfileInput,
  askOutSignalInput,
  compatibilityInput,
  invitationInput,
  nextBestActionInput,
  openerInput,
  replySuggestionsInput,
  summarizeConversationInput,
  tasks,
} from "./tasks";

import type { EngineType } from "./provider";
import type { TaskName, TaskInput, TaskOutput } from "./tasks";

export interface HeuristicResult {
  engine: EngineType;
  data: TaskOutput<TaskName>;
  notes: string[];
}

const hasQuestions = (text: string) =>
  /(؟|\?)/.test(text) || /(how|what|why|when|where|do you|are you)/i.test(text);

const normalizeInterest = (item: string) => item.trim().toLowerCase();

const commonInterests = (a: string[], b: string[]) => {
  const setB = new Set(b.map(normalizeInterest));
  return a.filter((item) => setB.has(normalizeInterest(item))).slice(0, 10);
};

export const runHeuristic = (
  task: TaskName,
  // Accepts unknown: the task's own zod schema validates and applies defaults.
  rawInput: unknown,
): HeuristicResult => {
  let input = tasks[task].input.parse(rawInput) as TaskInput<TaskName>;
  const notes = [
    "Rule-based assistant — configure an AI provider (local Ollama or cloud) for richer help.",
  ];

  switch (task) {
    case "analyze-profile": {
      const input_ = input as z.infer<typeof analyzeProfileInput>;
      const strengths: string[] = [];
      const improvements: Array<{ title: string; detail: string }> = [];
      const bioWords = input_.bio.trim().split(/\s+/).filter(Boolean).length;

      if (bioWords >= 20) {
        strengths.push("Your bio gives enough detail to start conversations.");
      } else {
        improvements.push({
          title: "Expand your bio",
          detail: "Aim for 2–3 sentences about what makes you, you.",
        });
      }
      if (input_.prompts.length >= 2) {
        strengths.push("Prompts give matches easy conversation openers.");
      } else {
        improvements.push({
          title: "Add prompts",
          detail: "Two prompts make it much easier for matches to message you.",
        });
      }
      if (input_.photoCount >= 3) {
        strengths.push("Multiple photos build trust and show range.");
      } else {
        improvements.push({
          title: "Add photos",
          detail:
            "Use at least 3 photos: one clear face shot, one doing something you love.",
        });
      }
      if (input_.languages.includes("ar") && input_.languages.includes("en")) {
        strengths.push("Bilingual profile reaches more people.");
      }

      const score = Math.min(
        100,
        Math.min(bioWords, 40) * 1.2 +
          input_.prompts.length * 15 +
          Math.min(input_.photoCount, 5) * 6 +
          (input_.languages.length > 1 ? 8 : 0),
      );

      return {
        engine: Engine.HEURISTIC,
        data: {
          score: Math.round(score),
          summary:
            score >= 70
              ? "Solid profile. Small tweaks will make it stronger."
              : "Your profile has room to grow — a few changes will get more conversations started.",
          strengths,
          improvements,
        },
        notes,
      };
    }

    case "improve-bio": {
      const input_ = input as z.infer<typeof analyzeProfileInput>;
      const wantsAr = input_.languages.includes("ar");
      const variants: Array<{ text: string; language: "en" | "ar" }> = [];
      const interestsHint =
        input_.prompts[0]?.answer ?? input_.bio.slice(0, 60);

      variants.push({
        text: `Looking for someone who makes ordinary plans feel worth keeping. ${interestsHint}`.trim(),
        language: "en",
      });
      if (wantsAr) {
        variants.push({
          text: "أبحث عن شخص يجعل الخطط العادية تستحق العناء. دعنا نبدأ بفنجان قهوة ونتكلم.",
          language: "ar",
        });
      }
      return {
        engine: Engine.HEURISTIC,
        data: {
          variants,
          tips: [
            "Keep it true to you — specific details beat generic lines.",
            "One clear sentence about what you are looking for works better than a list.",
          ],
        },
        notes,
      };
    }

    case "reply-suggestions": {
      const input_ = input as z.infer<typeof replySuggestionsInput>;
      const last = input_.messages[input_.messages.length - 1];
      const lang =
        input_.language === "ar" || last?.language === "ar" ? "ar" : "en";
      const interest = input_.sharedInterests[0];

      const text = interest
        ? lang === "ar"
          ? `ذكرت ${input_.matchName} ${interest} — أنا مهتم أيضًا. ما آخر شيء جرّبته فيها؟`
          : `You mentioned ${interest} — same here. What's the last thing you tried with it?`
        : lang === "ar"
          ? "يبدو هذا ممتعًا. احكِ لي المزيد؟"
          : "That sounds fun. Tell me more?";

      return {
        engine: Engine.HEURISTIC,
        data: {
          suggestions: [{ text, language: lang }],
          reasoning: interest
            ? `Built around the shared interest "${interest}" to keep the conversation concrete.`
            : "A short, curious reply keeps momentum without pressure.",
        },
        notes,
      };
    }

    case "opener": {
      const input_ = input as z.infer<typeof openerInput>;
      const lang = input_.language === "ar" ? "ar" : "en";
      const interest = input_.sharedInterests[0];

      return {
        engine: Engine.HEURISTIC,
        data: {
          suggestions: [
            {
              text: interest
                ? lang === "ar"
                  ? `مرحبًا ${input_.matchName} — رأيت أنك تحب ${interest}. أفضل توصية؟`
                  : `Hi ${input_.matchName} — saw you're into ${interest}. Best recommendation?`
                : lang === "ar"
                  ? `مرحبًا ${input_.matchName} — ما شيء صغير جعل أسبوعك أفضل؟`
                  : `Hi ${input_.matchName} — what's one small thing that made your week better?`,
              language: lang,
            },
          ],
          reasoning: interest
            ? `Opens with the shared interest "${interest}" — specific beats generic.`
            : "A light, answerable question is the easiest way to get a reply.",
        },
        notes,
      };
    }

    case "invitation": {
      const input_ = input as z.infer<typeof invitationInput>;
      const lang = input_.language === "ar" ? "ar" : "en";
      const interest = input_.sharedInterests[0];

      return {
        engine: Engine.HEURISTIC,
        data: {
          drafts: [
            {
              text: interest
                ? lang === "ar"
                  ? `إذا كنت متاحًا هذا الأسبوع، ما رأيك أن نجرب ${interest} معًا؟`
                  : `If you're free this week — want to try ${interest} together?`
                : lang === "ar"
                  ? "إذا كنت متاحًا هذا الأسبوع، قهوة؟"
                  : "If you're free this week — coffee?",
              language: lang,
            },
          ],
          activityIdeas: [
            interest
              ? `Something around ${interest}`
              : "Coffee at a quiet café",
            lang === "ar" ? "نزهة قصيرة" : "A short walk",
          ],
        },
        notes,
      };
    }

    case "ask-out-signal": {
      const input_ = input as z.infer<typeof askOutSignalInput>;
      const msgs = input_.messages;
      const them = msgs.filter((m) => m.role === "them");
      const theirQuestions = them.filter((m) => hasQuestions(m.content)).length;
      const length = msgs.length;
      const readiness =
        length >= 12 && theirQuestions >= 3
          ? ("high" as const)
          : length >= 6 && theirQuestions >= 1
            ? ("medium" as const)
            : ("low" as const);

      const reasons = [
        `${length} messages exchanged, ${theirQuestions} questions from ${input_.matchName}.`,
        readiness === "high"
          ? "Mutual curiosity is established — a low-pressure invitation is the natural next step."
          : readiness === "medium"
            ? "There is momentum. Keep the conversation going one or two more exchanges before inviting."
            : "Too early to invite. Build a little more rapport first.",
      ];

      return {
        engine: Engine.HEURISTIC,
        data: {
          readiness,
          reasons,
          suggestedInvitation: "If you're free this week — coffee?",
        },
        notes,
      };
    }

    case "compatibility": {
      const input_ = input as z.infer<typeof compatibilityInput>;
      const shared = commonInterests(
        input_.userInterests,
        input_.matchInterests,
      );
      const score = Math.min(
        100,
        shared.length * 20 + (input_.userBio && input_.matchBio ? 10 : 0),
      );

      return {
        engine: Engine.HEURISTIC,
        data: {
          score,
          sharedInterests: shared,
          reasons: shared.length
            ? [
                `You both listed: ${shared.join(", ")}.`,
                "Shared interests give you a natural first topic.",
              ]
            : [
                "No overlapping interests listed yet — that is fine, opposites often work.",
              ],
        },
        notes,
      };
    }

    case "summarize-conversation": {
      const input_ = input as z.infer<typeof summarizeConversationInput>;
      const last =
        input_.messages[input_.messages.length - 1] ?? input_.messages[0];
      const theirMessages = input_.messages.filter(
        (m) => m.role === "them",
      ).length;

      if (!last) {
        return {
          engine: Engine.HEURISTIC,
          data: {
            summary: "No messages to summarize yet.",
            openThreads: [],
            tone: "friendly",
          },
          notes,
        };
      }

      return {
        engine: Engine.HEURISTIC,
        data: {
          summary:
            // Cap the carried-over summary: repeated summarize calls keep
            // prepending, which would otherwise grow without bound.
            (input_.previousSummary
              ? `${input_.previousSummary.slice(0, 400)} `
              : "") +
            `${input_.messages.length} messages so far (${theirMessages} from ${input_.matchName}). Last message: "${last.content.slice(0, 120)}"`,
          openThreads: hasQuestions(last.content)
            ? [last.content.slice(0, 100)]
            : [],
          tone: "friendly",
        },
        notes,
      };
    }

    case "next-best-action": {
      const input_ = input as z.infer<typeof nextBestActionInput>;
      const lang = input_.language === "ar" ? "ar" : "en";
      const them = input_.messages.filter((m) => m.role === "them");
      const me = input_.messages.filter((m) => m.role === "me");

      if (input_.hasDatePlan) {
        return {
          engine: Engine.HEURISTIC,
          data: {
            type: "plan_date",
            action: "Confirm the details of your upcoming date.",
            why: "A confirmed time and place removes the most common reason plans fall through.",
          },
          notes,
        };
      }

      if (!input_.hasProfile) {
        return {
          engine: Engine.HEURISTIC,
          data: {
            type: "improve_profile",
            action:
              "Set up your dating profile so SWAY can help you start conversations.",
            why: "SWAY gives better suggestions when it knows your profile and preferences.",
          },
          notes,
        };
      }

      if (input_.messages.length === 0) {
        const interest = input_.sharedInterests[0];
        const draft = interest
          ? lang === "ar"
            ? `مرحبًا ${input_.matchName} — رأيت أنك تحب ${interest}. أفضل توصية؟`
            : `Hi ${input_.matchName} — saw you're into ${interest}. Best recommendation?`
          : lang === "ar"
            ? `مرحبًا ${input_.matchName} — ما شيء صغير جعل أسبوعك أفضل؟`
            : `Hi ${input_.matchName} — what's one small thing that made your week better?`;

        return {
          engine: Engine.HEURISTIC,
          data: {
            type: "reply_now",
            action: `Send an opener to ${input_.matchName}.`,
            why: interest
              ? `You share an interest (${interest}) — the easiest way to start a real conversation.`
              : "A specific, light question gets the most replies.",
            draft,
            draftLanguage: lang,
          },
          notes,
        };
      }

      if (input_.lastMessageFromThem) {
        return {
          engine: Engine.HEURISTIC,
          data: {
            type: "reply_now",
            action: `Reply to ${input_.matchName}.`,
            why: `${input_.matchName} replied last — keeping momentum matters more than the perfect words.`,
            draft:
              lang === "ar"
                ? "يبدو هذا ممتعًا. احكِ لي المزيد؟"
                : "That sounds fun. Tell me more?",
            draftLanguage: lang,
          },
          notes,
        };
      }

      if (input_.messages.length >= 12 && them.length >= 5 && me.length >= 5) {
        return {
          engine: Engine.HEURISTIC,
          data: {
            type: "ask_out",
            action: `Ask ${input_.matchName} out.`,
            why: "You have established shared interests and the conversation is progressing naturally.",
            draft:
              lang === "ar"
                ? "إذا كنت متاحًا هذا الأسبوع، قهوة؟"
                : "If you're free this week — coffee?",
            draftLanguage: lang,
          },
          notes,
        };
      }

      if (input_.lastMessageAgeHours >= 48) {
        return {
          engine: Engine.HEURISTIC,
          data: {
            type: "follow_up",
            action: `Send a light follow-up to ${input_.matchName}.`,
            why: "The conversation went quiet for two days — one casual message usually restarts it.",
            draft:
              lang === "ar"
                ? "لست متأكدًا إن وصلت رسالتي — كيف كان يومك؟"
                : "Not sure my last message reached you — how's your week going?",
            draftLanguage: lang,
          },
          notes,
        };
      }

      return {
        engine: Engine.HEURISTIC,
        data: {
          type: "wait",
          action: "Wait for a reply.",
          why: "You sent the last message. A follow-up now feels pushy — check back tomorrow.",
        },
        notes,
      };
    }
  }
};
