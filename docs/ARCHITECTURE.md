# SWAY — Architecture

Monorepo (Turbostarter base): pnpm + Turborepo. The product is the web app; Postgres replaces the spec's Supabase with equivalent guarantees (auth + row isolation enforced server-side).

```
apps/web                Next.js 16.4 App Router (RSC-first, mobile-first responsive)
  src/app/[locale]/
    (marketing)/        Landing, pricing (Free/Pro/Autopilot), blog, legal
    auth/               Better Auth flows (login, register, password, passkey…)
    onboarding/         Conversational setup (< 2 min)
    dashboard/(user)/   THE APP: today, discover, conversations, dates, settings
  src/app/api/[...route]  Hono API mounted in-process
packages/api            Hono modules — sway module owns all product endpoints
packages/ai             @workspace/ai — provider-agnostic AI abstraction (server-only)
packages/db             Drizzle schema + migrations (auth, billing, sway)
packages/auth           Better Auth (email, social, passkey, OTP…)
packages/ui(-web)       Design tokens, shadcn-style Base UI components
packages/billing        Plans: Free / Pro / Autopilot (config-driven)
packages/i18n           en + ar (RTL)
```

## Request flow

```
Browser (RSC + TanStack Query)
  → hc<AppRouter> typed RPC (cookies forwarded)
    → Hono /api/sway/* (enforceAuth → rate-limit → zod validate → handler)
      → Drizzle (Postgres) — every query scoped by userId (isolation)
      → @workspace/ai (provider chain: cloud → ollama → heuristic fallback)
```

## AI provider abstraction (`packages/ai`)

Single interface; features never import a vendor SDK. Provider chain selected per request:

1. **local** — Ollama when `OLLAMA_BASE_URL` is set (optional `OLLAMA_MODEL`), keeping all content on-device.
2. **cloud** — OpenAI-compatible endpoint when `OPENAI_API_KEY` is set (optional `OPENAI_BASE_URL`, `AI_MODEL`).
3. **heuristic** — deterministic rule-based engine, always available. Clearly labeled in responses (`engine: "heuristic"`); never presented as an LLM.

Every AI task declares a **Zod schema**; all outputs are validated before reaching the client. Failures degrade to the heuristic engine with an explanatory note — the product never hard-fails on model unavailability. Usage (tokens, engine, task, latency) is recorded per call in `ai_usage` for cost analytics.

Tasks: `analyze-profile`, `improve-bio`, `reply-suggestions`, `opener`, `compatibility`, `summarize-conversation`, `next-best-action`.

Context management: long conversations are windowed (last N messages per task; conversation summaries are produced on demand and shown in the UI). Match memories are displayed alongside conversations and injected into the conversation-coach (reply/opener) and next-best-action task inputs — top 20, pinned + newest first.

## Data isolation & security

- All sway tables keyed by `user_id` with FK cascade; handlers derive `user_id` from the session (`c.var.user.id`), never from client input.
- Rate limiting middleware (per-user+route buckets, in-memory; swap for Redis at scale).
- Secrets only in server packages (`@workspace/ai`, `@workspace/api`) — never `NEXT_PUBLIC_*`.
- Automation: every applied action is recorded in `action_logs` with idempotency keys (duplicate prevention). ASK mode requires per-action approval; OFF/paused blocks applying actions server-side. Per-action permission grants and `dailyLimit` are stored and enforced as limits are wired into the decision path.
- Telegram: webhook route validates `X-Telegram-Bot-Api-Secret-Token`; chat ids linked via one-time code; notifications exclude conversation content by default.
- Data export (JSON) and full deletion (cascade) endpoints in `/api/sway/privacy`.

## Telegram companion

`/api/sway/telegram/webhook` (set with `TELEGRAM_BOT_TOKEN` + `TELEGRAM_WEBHOOK_SECRET`): daily summary, new recommendations, reminders, approve/reject by id, pause automation, upcoming plans. Boundary: without a configured token the API returns a clear "not configured" state surfaced in Settings.

## Deliberate boundaries (honest scope)

- **No platform scraping/automation.** Matches and conversations are user-imported (paste/import flows). Integration boundary documented in code + settings UI.
- **Extension + native mobile** are scaffolded by the monorepo but out of scope for this iteration; the API is client-agnostic (cookie auth + typed RPC) so they can consume the same endpoints.
- **Billing providers** need real credentials; plans/pricing UI and subscription records work with the config-driven engine, checkout requires provider keys (documented in `.env.example`).
