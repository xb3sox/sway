import { describe, expect, it } from "vitest";

import { runHeuristic } from "../heuristics";
import { detectLanguage } from "../language";
import { tasks } from "../tasks";

describe("detectLanguage", () => {
  it.each([
    ["hello there", "en"],
    ["مرحبا بك", "ar"],
    ["hi كيف حالك", "mixed"],
    ["coffee? ☕", "en"],
    ["", "en"],
  ])("detects %s as %s", (text, expected) => {
    expect(detectLanguage(text)).toBe(expected);
  });
});

describe("runHeuristic", () => {
  it("every task returns schema-valid output with the heuristic engine", () => {
    const sampleInputs: Record<string, unknown> = {
      "analyze-profile": {
        displayName: "Sami",
        bio: "Coffee, climbing, and long walks",
        prompts: [{ question: "Two truths", answer: "a" }],
        photoCount: 3,
        languages: ["en"],
      },
      "improve-bio": {
        displayName: "Sami",
        bio: "",
        prompts: [],
        photoCount: 0,
        languages: ["en", "ar"],
      },
      "reply-suggestions": {
        matchName: "Lina",
        messages: [{ role: "them", content: "hey! how are you?" }],
        sharedInterests: ["climbing"],
      },
      opener: { matchName: "Lina", sharedInterests: ["coffee"] },
      invitation: { matchName: "Lina", sharedInterests: ["climbing"] },
      "ask-out-signal": {
        matchName: "Lina",
        messages: Array.from({ length: 14 }, (_, i) => ({
          role: i % 2 === 0 ? "me" : "them",
          content:
            i % 2 === 0 ? "nice!" : "what do you think? tell me more please",
        })),
      },
      compatibility: {
        matchName: "Lina",
        matchInterests: ["climbing", "coffee", "art"],
        userInterests: ["coffee", "running"],
      },
      "summarize-conversation": {
        matchName: "Lina",
        messages: [
          { role: "them", content: "what are you up to this weekend?" },
        ],
      },
      "next-best-action": {
        matchName: "Lina",
        messages: [
          { role: "them", content: "hi" },
          { role: "me", content: "hey" },
          { role: "them", content: "what do you do for fun?" },
          { role: "me", content: "climbing" },
          { role: "them", content: "oh nice, indoor or outdoor?" },
          { role: "me", content: "both" },
          { role: "them", content: "cool, we should go sometime" },
          { role: "me", content: "sure" },
          { role: "them", content: "when are you free?" },
          { role: "me", content: "weekends" },
          {
            role: "them",
            content: "same here, what about coffee this saturday?",
          },
          { role: "me", content: "deal" },
        ],
        sharedInterests: ["coffee"],
        lastMessageFromThem: false,
        hasProfile: true,
      },
    };

    for (const task of Object.keys(tasks)) {
      const result = runHeuristic(task as never, sampleInputs[task] as never);

      expect(result.engine).toBe("heuristic");
      expect(
        tasks[task as keyof typeof tasks].output.safeParse(result.data).success,
      ).toBe(true);
      expect(result.notes.length).toBeGreaterThan(0);
    }
  });

  it("next-best-action prioritizes ask_out on established conversations", () => {
    const result = runHeuristic("next-best-action", {
      matchName: "Lina",
      sharedInterests: ["coffee"],
      messages: Array.from({ length: 14 }, (_, i) => ({
        role: i % 2 === 0 ? "me" : "them",
        content: i % 2 === 0 ? "haha same" : "what about you? do you like it?",
      })),
      lastMessageAgeHours: 2,
      lastMessageFromThem: false,
      hasProfile: true,
      hasDatePlan: false,
      language: "en",
    });

    const data = result.data as Extract<typeof result.data, { type: string }>;
    expect(data.type).toBe("ask_out");
    expect(data.draft).toBeTruthy();
  });

  it("next-best-action never claims certainty about the other person", () => {
    const result = runHeuristic("next-best-action", {
      matchName: "Lina",
      messages: [],
      hasProfile: true,
      language: "en",
    });

    const data = result.data as Extract<typeof result.data, { why: string }>;
    const why = data.why.toLowerCase();
    expect(why).not.toMatch(
      /she (will|definitely)|he (will|definitely)|they definitely (will|like)/,
    );
  });

  it("ask-out-signal respects message reciprocity", () => {
    const low = runHeuristic("ask-out-signal", {
      matchName: "Lina",
      messages: [{ role: "me", content: "hi" }],
    });
    const lowData = low.data as Extract<typeof low.data, { readiness: string }>;
    expect(lowData.readiness).toBe("low");

    const high = runHeuristic("ask-out-signal", {
      matchName: "Lina",
      messages: Array.from({ length: 14 }, (_, i) => ({
        role: i % 2 === 0 ? "me" : "them",
        content: "what do you think? how was it?",
      })),
    });
    const highData = high.data as Extract<
      typeof high.data,
      { readiness: string }
    >;
    expect(highData.readiness).toBe("high");
  });

  it("improve-bio returns Arabic variant when Arabic is a profile language", () => {
    const result = runHeuristic("improve-bio", {
      displayName: "Sami",
      bio: "x",
      prompts: [],
      photoCount: 0,
      languages: ["en", "ar"],
    });

    const bioData = result.data as Extract<
      typeof result.data,
      { variants: Array<{ language: string }> }
    >;
    expect(bioData.variants.some((v) => v.language === "ar")).toBe(true);
  });
});
