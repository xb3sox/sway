# SWAY — Architecture

Monorepo (Turbostarter base): pnpm + Turborepo. The product ships as the SWAY Chrome extension (side panel + popup) over the same screens as the web dashboard; Postgres replaces the spec's Supabase with equivalent guarantees (auth + row isolation enforced server-side).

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
packages/sway           @workspace/sway — shared SWAY screens (web + extension shells)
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

## Chrome extension

The extension (apps/extension, WXT + MV3) is the primary product surface per the plan:

- **Side panel** (`sidepanel.html`): the SWAY app — session gate (no credential storage; the Better Auth session cookie is shared with the web app, attached via `credentials: "include"` + `host_permissions`), onboarding gate, and five destinations (Today, Discover, Conversations, Dates, Settings) rendered from `@workspace/sway`. Destination links switch tabs via the extension shell; conversation detail gets the id as a prop.
- **Popup**: session state, today's Next Best Action with approve/skip, usage counter, "Open side panel" (`chrome.sidePanel.open`), dashboard link.
- **Options page**: the full SWAY app in a tab.
- **Manifest minimization**: `storage`, `cookies` (locale/session), `sidePanel`; host permissions limited to the app URL; **no content scripts** (V1 is manual-paste per the plan's assisted-access modes — platform adapters are future work with per-domain matches), no newtab/devtools overrides (starter scaffolding removed).
- **Screens are shared, not forked**: `packages/sway` screens receive navigation (SwayShellProvider) and the API client (setSwayApiClient) from each shell; the extension client sends `x-client-platform: EXTENSION`.
- **Assisted page access — Tinder adapter** (first supported platform):
  - Content script is registered **only** for tinder.com and does nothing on load; it answers exactly one explicit message (`extractPage`) from the side panel and returns the visible page context (page type, match name, bio, message thread with role attribution via the visually-hidden role markers). Strictly read-only — no clicks, no typing, no network calls; data leaves the page only on the panel's per-use request, is zod-validated as untrusted input, and flows through the same API the manual flows use.
  - **Automatic sync** (default on, pausable from the sync card): when the focused tab is tinder.com, the side panel reads the visible conversation, find-or-creates the match, reuses the idempotent conversation endpoint, and appends only unseen messages (role+content dedupe). Re-syncs every 15s while the thread is open and on tab/URL changes; the card keeps the last outcome visible with clear status/error copy and a manual-paste fallback message. Auto-send stays impossible — applying messages remains approve/copy (plan §07).
  - Selectors are pinned by a vitest fixture test built from the live DOM (sanitized: synthetic names/messages, no personal data) — a Tinder redesign is a single-file fix plus fixture refresh. Known limitation: matches are identified by display name, so two platform matches sharing a first name map to one SWAY conversation until a platform-id mapping lands; imports keep original message timestamps and resume cleanly after rate-limit interruptions.
  - Host permissions are limited to the app origin + tinder.com (documented for the store listing).
- **E2E** (`apps/extension/e2e`, Playwright + `--load-extension`): 7 tests across 6 spec files — sign-in gate, web-app sign-in flow with shared session (asserting the signed-in state), authenticated popup, side panel navigation, fresh-user onboarding gate (idempotent via a DB reset helper).

## Chrome Web Store readiness

- Package: `pnpm --filter extension build:chrome` → `apps/extension/build/extension-1.3.3-chrome.zip` (MV3, verified build).
- Permissions justification (submission field): `storage` (theme/locale), `cookies` (share the web session + locale), `sidePanel` (product UI); host permission is the product's own backend origin only. No host content access, no remote code, CSP-compliant bundled assets.
- Required before submission: store listing assets (icons at 128px exist; screenshots from the side panel), privacy policy URL, `VITE_SITE_URL` pointed at the production origin, and a review of `browser_specific_settings.gecko.data_collection_permissions` for Firefox builds.

## Telegram companion

`/api/sway/telegram/webhook` (set with `TELEGRAM_BOT_TOKEN` + `TELEGRAM_WEBHOOK_SECRET`): daily summary, new recommendations, reminders, approve/reject by id, pause automation, upcoming plans. Boundary: without a configured token the API returns a clear "not configured" state surfaced in Settings.

## Deliberate boundaries (honest scope)

- **No platform scraping/automation.** Matches and conversations are user-imported (paste/import flows). Integration boundary documented in code + settings UI.
- **Native mobile** is scaffolded by the monorepo but out of scope for this iteration; the API is client-agnostic (cookie auth + typed RPC) so it can consume the same endpoints.
- **Billing providers** need real credentials; plans/pricing UI and subscription records work with the config-driven engine, checkout requires provider keys (documented in `.env.example`).
