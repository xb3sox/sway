import { describe, expect, it } from "vitest";

import { aiNeed, canTryAnyway } from "./ai-need";
import { DEFAULT_SETTINGS } from "./storage";

import type { AiNeedInput } from "./ai-need";

/** Signed in, no plan, nothing set up: every case changes only what it names. */
const nothing: AiNeedInput = {
  settings: DEFAULT_SETTINGS,
  builtin: "unavailable",
  account: { userId: "user-1", isPending: false, cloudAi: false },
  cloudAi: false,
  consent: null,
};
const free = nothing.account;
const plus = { ...free, cloudAi: true };
const settings = (more: Partial<AiNeedInput["settings"]>) => ({
  settings: { ...DEFAULT_SETTINGS, ...more },
});

describe("what someone without a working AI has to do", () => {
  it.each<[string, Partial<AiNeedInput>, ReturnType<typeof aiNeed>]>([
    // Nothing set up. Ollama and the browser's AI are always tried, so their
    // place in the order says nothing.
    ["nothing set up", {}, "connect"],
    ["signed out", { account: { ...free, userId: null } }, "connect"],
    ["a browser AI to download first", { builtin: "downloadable" }, "connect"],
    [
      "a hosted AI without its key",
      settings({ providers: { openai: { key: "", model: "" } } }),
      "connect",
    ],
    [
      "the plan check failed: never called ended",
      { consent: "user-1" },
      "connect",
    ],

    // Plus, Cloud not turned on.
    ["Plus with Cloud off", { account: plus, cloudAi: true }, "cloudOff"],
    [
      "Plus, Cloud turned on by another account",
      { account: plus, cloudAi: true, consent: "user-2" },
      "cloudOff",
    ],
    [
      "Plus with Cloud picked but off",
      { account: plus, cloudAi: true, ...settings({ aiProvider: "cloud" }) },
      "cloudOff",
    ],
    [
      "Plus, but only another AI may be used: Cloud would not help",
      { account: plus, cloudAi: true, ...settings({ aiProvider: "openai" }) },
      "connect",
    ],

    // The plan is over, or waits for a payment, with Cloud ever on or not.
    [
      "the plan ended",
      { account: { ...free, hasEndedPlan: true }, consent: "user-1" },
      "planEnded",
    ],
    [
      "the plan ended, Cloud was never on",
      { account: { ...free, hasEndedPlan: true } },
      "planEnded",
    ],
    [
      "a payment is due",
      { account: { ...free, hasOpenSubscription: true }, consent: "user-1" },
      "paymentDue",
    ],
    [
      "a payment is due, Cloud was never on",
      { account: { ...free, hasOpenSubscription: true } },
      "paymentDue",
    ],

    // Something can write, or nobody knows yet.
    ["Cloud on", { account: plus, cloudAi: true, consent: "user-1" }, null],
    [
      "Cloud just refused, the plan check still says yes: the cause says more",
      { account: plus, cloudAi: false, consent: "user-1" },
      null,
    ],
    ["the browser's AI", { builtin: "available" }, null],
    [
      "a key, also after the plan ended",
      {
        consent: "user-1",
        ...settings({ providers: { openai: { key: "k", model: "" } } }),
      },
      null,
    ],
    ["Ollama answered before", settings({ ollamaModel: "llama3" }), null],
    ["Ollama is picked", settings({ aiProvider: "ollama" }), null],
    [
      "Ollama at the user's own address",
      settings({ ollamaUrl: "http://localhost:9999" }),
      null,
    ],
    [
      "still asking who is signed in",
      { account: { ...free, isPending: true } },
      null,
    ],
    ["still asking the browser", { builtin: null }, null],
  ])("%s", (_, more, need) => {
    expect(aiNeed({ ...nothing, ...more })).toBe(need);
  });
});

describe("writing can be tried with nothing known to be set up", () => {
  it.each<[string, Parameters<typeof settings>[0], boolean]>([
    ["Auto tries Ollama where it normally runs", {}, true],
    ["Cloud picked but off falls back to Auto", { aiProvider: "cloud" }, true],
    ["only a hosted AI without its key", { aiProvider: "openai" }, false],
  ])("%s", (_, more, expected) => {
    expect(canTryAnyway(settings(more).settings, false)).toBe(expected);
  });
});
