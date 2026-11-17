# SWAY — Product Requirements Document

**SWAY. Dating, with better direction.**

SWAY is a personal AI dating companion. It understands your personality, learns your preferences, helps manage conversations, and makes moving from matches to real dates easier. It is not a dating app, not a chatbot, not a pickup-line generator, and never an unauthorized automation bot for dating platforms.

## Positioning

- **Category:** Personal AI Dating Companion.
- **Promise:** More confidence, less effort, better connections.
- **North-star metric:** Confirmed dates per active user.
- **Loop:** PROFILE → DISCOVER → CONVERSATION → DATE → LEARNING.

## Users and languages

- Primary: English and Arabic speakers (incl. mixed-language and dialect conversations), mobile-first, privacy-conscious.
- Product UI ships in `en` and `ar` (RTL). Other locales fall back to English.

## Core capabilities

| Capability                | What it does                                                                                                                                               | Key rule                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Profile Intelligence      | Analyzes and improves user-provided dating profiles (bio, prompts); suggests photo presentation improvements; generates alternatives in Arabic and English | Preserve authenticity; user approves everything            |
| Smart Discovery           | Analyzes user-provided match profiles, identifies shared interests, explains compatibility reasoning                                                       | Never claim attraction/certainty about the other person    |
| Conversation Intelligence | Analyzes conversation context, suggests replies/openers/follow-ups in the user's voice, learns writing style                                               | Never auto-sends without permission; supports ar/en/mixed  |
| Date Planner              | Detects ask-out opportunities, drafts natural invitations, proposes activities, tracks proposed/accepted/confirmed/cancelled                               | All coordination with explicit user consent                |
| Personal AI Memory        | Persistent, transparent, editable memory of preferences, voice, boundaries, match-specific facts, outcomes                                                 | Editable and exportable; never used for unrelated purposes |

## Signature experience: Next Best Action

Every important recommendation answers three questions: What should I do? Why? What happens next? Each recommendation carries a suggested draft (when applicable) and four outcomes: **Approve**, **Edit**, **Skip**, **Remind me later**. Recommendations never claim certainty about another person's feelings.

## Automation

Three global modes: **ASK** (prepare + request approval), **AUTO** (perform explicitly authorized actions only), **OFF** (suggestions only). Per-action and per-platform permissions, action history with failure notifications, duplicate prevention, cancellation where possible.

**Hard boundary:** SWAY never scrapes, accesses, or automates dating platforms without authorization. Content enters via manual imports, user-pasted profiles/conversations, and approval-based workflows. Official APIs only, where they exist.

## Navigation

Four primary destinations, plus settings:

1. **TODAY** — one prominent next best action, conversation summary, reminders, upcoming dates, AI activity indicator.
2. **DISCOVER** — profile analysis, match profiles with shared-interest signals and explainable compatibility.
3. **CONVERSATIONS** — matches, chat context, inline AI suggestions with one-tap rewrite/approve/edit, memory indicators.
4. **DATES** — invitations, scheduling, reminders, confirmed plans.

## Onboarding

Conversational, under two minutes: dating goals → relationship preferences → voice/personality → languages → boundaries → automation mode. Every question explains why it is asked; optional steps are skippable.

## Subscriptions

|                               | FREE    | PRO        | AUTOPILOT |
| ----------------------------- | ------- | ---------- | --------- |
| Profile coaching              | Basic   | Advanced   | Advanced  |
| Conversation assistance       | Limited | Advanced   | Advanced  |
| Match memory                  | —       | Persistent | Advanced  |
| Recommendations               | Basic   | Advanced   | Advanced  |
| Date planning                 | —       | Yes        | Yes       |
| Automation + Telegram control | —       | —          | Yes       |

Plans map to existing billing infrastructure: FREE→Free, PREMIUM→Pro, ENTERPRISE→Autopilot. Usage limits displayed before any charge; no unexpected costs.

## Edge cases (must handle, never fake)

No matches · no conversations · missing profile data · incomplete messages · long conversations (summarized context) · ambiguous/sarcastic messages · wrong tone or language detection · Arabic dialects and mixed-language text · model/browser unavailability · offline · failed uploads · expired auth · disconnected integrations · duplicate actions · permission changes · deleted matches · cancelled dates · subscription expiry · suspicious behavior · user regret after sending (retract draft, log outcome) · data export and deletion.

Failures are always explained clearly. SWAY never invents successful operations or information about matches.

## Analytics

Onboarding completion · time to first value · recommendation acceptance · conversation quality feedback · meaningful conversations · date invitations · confirmed dates · retention · AI inference cost · automation errors. Optimizes confirmed dates, never swipe counts or message volume.

## Non-goals

Sending messages on dating platforms autonomously without explicit per-action authorization; scraping; fake profiles or persona generation; multi-player/org workflows; native mobile apps in v1 (mobile-first responsive web ships first; Expo app is scaffolded by the monorepo but out of scope for this iteration).
