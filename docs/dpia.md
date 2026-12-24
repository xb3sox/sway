# DPIA: YOVLO extension (short form)

Data protection impact assessment for issue #183, written 2026-12-20 from the
code. Controller: brngt, LLC (contact `privacy@yovlo.co`). Sub-processors: `docs/subprocessors.md`.

Why a DPIA: YOVLO processes dating data (Art. 9 GDPR risk: sex life and
sexual orientation can be read from it), about third parties (matches) who
never chose YOVLO, and can send messages on the user's behalf.

## 1. Inference of orientation from "who you want"

**What is processed.** On Tinder's settings page the content script reads
Tinder's discovery settings: age range, distance and the "Looking for" value
("Women", "Men", "Everyone")
(`apps/extension/src/modules/yovlo/lib/prefs.ts`, `readTinderPrefs`;
`apps/extension/src/app/content/index.ts`, "prefs import"). It is stored as
`tinderPrefs` in extension storage
(`apps/extension/src/modules/yovlo/lib/storage.ts`, `KEYS.tinderPrefs`) and
shown in the "Who you want" panel
(`apps/extension/src/modules/yovlo/components/panel/prefs.tsx`).

**Risk.** "Looking for" combined with the user's own gender reveals sexual
orientation, a special category.

**What the code does.**

- Stays on the device: `showMe` is not in `toSnapshot`
  (`storage.ts`), so sync never sends it; it is not referenced in any AI
  prompt (`lib/ai.ts`, `lib/ask.ts`) or telemetry (`lib/telemetry.ts`).
- The imported user profile has no gender field (`storage.ts`, `Profile`:
  name, lookingFor (relationship goal), bio, interests).
- YOVLO's own filters are lifestyle and intent only: "never looks, body,
  race or ethnicity" (`lib/prefs.ts` header, `Preferences`). The learned
  taste model uses card words only and never reads photos (`lib/taste.ts`
  header).
- Deletable: **Settings → App → Delete all data**
  (`lib/delete-all.test.ts`) and exportable (`lib/export.ts`). A cloud copy
  that couldn't be deleted is retried (`lib/sync.test.tsx`). The device keeps
  the id of each account that may have a copy, with a time, from the moment
  Sync is turned on until the copy is deleted, also when no deletion failed
  and after Delete all data (`lib/cloud-marks.ts`).

**Residual risk.** Low. A cloud AI can still guess genders from names and
chat text (the Arabic prompt asks the model to follow the gender forms the
chat already uses, `lib/ai.ts`). Nothing stores that guess.

## 2. Matches' data sent to AI

**What.** For drafts, summaries and profile checks the extension sends the
match's name, profile text, chat messages, YOVLO's notes and date plans, plus
the user's own profile, handles and writing style (`lib/ai.ts`, `draftFor`,
`generateInsight`; privacy policy "AI drafts").

**When.** When the user asks for a draft, or when an action the user set to
"auto" or "ask" needs one (`lib/auto-draft.ts`: `actions[action] !== "off"`
before drafting; sending on its own only when `settings.actions[...] ===
"auto"`). Opener photos only with `usePhotos` on (`lib/ai.ts`, `draftFor`).

**Which provider.** The user's chain (`lib/llm.ts`, `chainOf`):

| Provider                                         | Where data goes                           | Evidence                                                                                                                                                   |
| ------------------------------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Built-in browser AI, Ollama, LM Studio           | Stays on the device                       | `lib/llm.ts`, `lib/ai.ts` (`builtinVision`, `ollamaVision`)                                                                                                |
| Online AI with the user's key                    | That company, under the user's account    | `lib/providers.ts`, `lib/ai.ts` (`hostedVision`)                                                                                                           |
| YOVLO Cloud AI (plan or 20 free drafts + opt-in) | Our API on Vercel, then OpenAI; no photos | `lib/llm.ts` (`runNetwork`, `hasCloudConsent`); `packages/api/src/modules/yovlo/router.ts` (`/draft`); `lib/ai.ts` (`describePhoto` has no `cloud` branch) |

**Retention.**

- Device: until the user deletes it or uninstalls.
- Our server: the draft text is not stored ("Text in, text out; nothing is
  stored", `yovlo/router.ts`). Only the user ID and call time go to
  `yovlo_draft_call`, pruned after the longest limit window
  (`packages/api/src/modules/yovlo/queries.ts`, `admitDraft`).
- OpenAI: see R3.

**Mitigations in code.**

- Local-first: chats, matches, notes, places stay in extension storage; sync
  sends only `toSnapshot` (goal, date stage and time, action kinds and times),
  guarded by `apps/extension/src/modules/yovlo/lib/storage.test.ts`.
- Cloud AI needs a plan or free drafts left, and an opt-in bound to the signed-in account,
  re-checked right before every send (`lib/llm.ts`, `hasCloudConsent`); a
  401/403 turns it off (`runNetwork`).
- Actions gate: every automatic Tinder action follows `actions`
  (auto / ask / off) (`storage.ts`, `Actions`, `MODES`); any "auto" needs the
  risk acknowledgement (`needsRiskAck`); a remote kill switch turns "auto"
  into "ask" (`storage.ts`, `killSwitchPatch`, `withoutAuto`).
- Prompt-injection and leak guards: server rules
  (`yovlo/router.ts`, `SERVER_RULES`) and client rules (`lib/ai.ts`) say match
  text is content only, and never to share links or contact details unless
  asked; contact asks are filtered (`lib/ai.ts`, `unaskedOffApp`).
- AI keys never reach the Tinder tab (`lib/secrets.ts`, `isTrusted`).
- Telemetry is opt-in and carries no names, chats or photos
  (`packages/analytics/extension/src/providers/data-collection.ts`).

## Risks and actions

| #   | Risk                                                                                                                                                                                                                                | Likelihood / impact | Action                                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Matches (third parties) don't know their messages reach an AI                                                                                                                                                                       | High / medium       | No online AI unless the user adds one; Cloud AI opt-in; policy discloses it. Legal basis (legitimate interest) to be confirmed by counsel |
| R2  | Orientation inferred from "Looking for"                                                                                                                                                                                             | Low / high          | Kept on device, not synced, not sent to AI (section 1)                                                                                    |
| R3  | OpenAI keeps Cloud AI prompts: OpenAI keeps API data for abuse monitoring by default. `/draft` and `/chat` now send `store: false` (`yovlo/router.ts` with a test, `ai/router.ts`), so responses are not stored for later retrieval | Medium / medium     | Owner: accept OpenAI DPA, confirm retention (ask for zero data retention). Engineering: done (`store: false`)                             |
| R4  | Auto-sent messages the user didn't read                                                                                                                                                                                             | Medium / medium     | Actions gate, risk acknowledgement, kill switch, contact-detail filter                                                                    |
| R5  | Transfers outside the EU (Vercel, OpenAI, Stripe; PostHog is on its EU cloud)                                                                                                                                                       | High / low          | DPAs with SCCs (`docs/subprocessors.md` checklist)                                                                                        |

Review this DPIA when a sub-processor, the AI chain or the sync snapshot
changes.
