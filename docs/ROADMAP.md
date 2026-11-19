# SWAY — Implementation Roadmap

Phase plan from the product spec, mapped to this codebase. Every phase runs on the same architecture and real persistent data (Postgres + Drizzle migrations).

## Phase 1 — Foundation (brand, auth, onboarding, shell)

- [x] SWAY theme tokens (violet palette, warm white, midnight) + logo/wordmark assets
- [x] Docs: PRD, DESIGN, ARCHITECTURE, SCHEMA, ROADMAP
- [x] Auth: email + social flows reused from base stack
- [x] Conversational onboarding (< 2 min, skippable steps)
- [x] App shell: 4 destinations (Today, Discover, Conversations, Dates) + Settings, mobile bottom tabs / desktop sidebar

## Phase 2 — Profile Coach, Conversation Coach, AI providers

- [x] `@workspace/ai` provider chain (cloud → ollama → heuristic), Zod-validated tasks, usage tracking
- [x] Profile analysis + bio improvements (ar/en alternatives)
- [x] Conversation coach: openers, reply suggestions (tone-aware), summarization for long threads

## Phase 3 — Memory, recommendations, Next Best Action

- [x] Match memory (transparent, editable, per-match facts)
- [x] Voice profile learning from approved suggestions + explicit feedback
- [x] Next Best Action engine (deterministic scoring + AI enrichment), Today dashboard

## Phase 4 — Date Planner, permissions, automation

- [x] Ask-out signal detection + invitation drafting
- [x] Date plan lifecycle (proposed → accepted → confirmed / cancelled), reminders
- [x] Automation modes (ASK/AUTO/OFF), per-action permissions, action log with idempotency, pause-all

## Phase 5 — Telegram + integration boundaries

- [x] Telegram webhook + account linking + commands (summary, approve, pause, plans)
- [x] Manual import flows for matches/conversations (no platform automation — policy boundary)
- [ ] Browser extension (scaffolded by monorepo; same API; future iteration)
- [ ] Native mobile app (Expo scaffold exists; future iteration)

## Phase 6 — Subscriptions, testing, production readiness

- [x] Plans mapped: Free / Pro / Autopilot (config + pricing UI + usage limits display)
- [x] Unit tests: NBA scoring, heuristic engine, rate limiter, schema validation, telegram parsing
- [x] Typecheck + lint (0 errors) + production build green
- [x] Full user-journey E2E against the production build: 15/15 checks (register→verify→onboarding→Today NBA→Discover profile+match+compatibility→conversation+suggestions+memory→date plan→settings→Arabic RTL)
- [ ] E2E suite expansion beyond the smoke journey
- [ ] Real payment-provider credentials + Telegram bot token in production env

## Deferred (named, not forgotten)

Extension UI, native app screens, Redis-backed rate limiting, vector-based memory retrieval, provider-failure alerting to Telegram.
