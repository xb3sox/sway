# SWAY — Personal AI Dating Companion

**Branch:** `feat/sway-product` (rebases cleanly onto `main`; origin `turbostarter/core` is read-only — push to your own remote to open the PR)

## Summary

Implements SWAY end to end on the existing Turbostarter architecture: brand identity, database schema, AI provider abstraction, API module, and the full B2C web product (onboarding → Today → Discover → Conversations → Dates → Settings), plus Arabic (RTL) localization and Telegram companion. No dating-platform automation — matches and conversations are user-imported, and every action is approval-gated by default.

## What's included

**Brand & design** — SWAY violet theme (oklch tokens, light/dark), S-mark logo + wordmark, SVG favicon.

**Database** (`packages/db/src/schema/sway.ts`, migrations 0016-0020) - 17 tables: dating profiles, preferences, boundaries, voice profiles, matches, conversations (unique per user+match), messages, match memories, AI recommendations, automation settings/permissions/rules, action logs (unique idempotency keys), date plans, feedback, AI usage (per-user daily metering), Telegram links (rotating expiring codes).

**AI layer** (`packages/ai`) — provider chain **Ollama (local) → OpenAI-compatible → deterministic heuristic fallback**, 7 Zod-validated tasks (analyze-profile, improve-bio, reply-suggestions, opener, compatibility, summarize, next-best-action; the unused invitation and ask-out-signal tasks were removed on Nov 19, 2026), untrusted-content fencing, voice-learning via approved-draft samples, daily usage metering.

**API** (`/api/sway/*`) — profile, matches (+compatibility on import), conversations (messages, suggestions, summarize), recommendations (refresh/decide — transactional with idempotency arbitration), dates, memory, automation (Ask/Auto/Off + pause + per-action grants), privacy (export + typed-DELETE with full cascade), usage meter, Telegram webhook (secret header, sender-identity check, private-chat only, per-chat rate limit, expiring link codes).

**Web app** — conversational onboarding (<2 min, every question explains why, skippable); Today (Next Best Action with Approve/Edit/Skip/Remind + usage meter + engine badge); Discover (profile save/analyze/improve-bio, match import with shared-interest compatibility + reasons); Conversations (imported threads, inline AI suggestions in the user's voice, transparent memory); Dates (lifecycle proposed→accepted→confirmed/cancelled); SWAY settings (voice, boundaries, automation, memory editor, Telegram link, export/delete).

**i18n** — `ar` locale (RTL, Arabic typeface) alongside en/es; sway + common + billing + marketing namespaces fully translated en+ar.

**Marketing** — SWAY hero/FAQ/pricing copy; Free/Pro/Autopilot plan naming (en+ar); all starter-kit purchase links, fake testimonials/newsletter, store badges and upsell dialogs removed.

## Hardening (audit pass)

- **Next.js 16.4.6** security upgrade (was 16.4.1) across `apps/web` and the analytics/monitoring devDeps; lockfile has no `16.4.1` references
- **Rate limiting** now counts mutating methods only (60/min writes, 300/min reads added to every GET) and keys unauthenticated traffic to one shared bucket instead of a spoofable header
- **i18n SSR** — per-locale client cache and synchronous init, so `/ar` renders Arabic on the server; `dayjs.locale` / `z.config` moved out of the render body into the locale effect
- **One Tap** — the client plugin and its effect are gated on a real Google client id, so the placeholder no longer produces a `POST /api/auth/one-tap → 404` on every login
- **Analytics** — PostHog is skipped unless a real key is configured (both init paths), removing repeated external 400s
- **Dashboard layout** — breadcrumb kept on every route (single-level pages rely on it as their only title), centred and RTL-aware; page headers and settings footers stack below `sm`; Discover actions single-column at 320 px; SWAY screens share one page-width primitive
- **Decision integrity** — snooze no longer blocks later decisions (transition-scoped idempotency key), approval respects the live-plan guard from both HTTP and Telegram, Telegram decisions obey automation pause and are audited
- **Usage/cost** — usage writes are awaited, so the configured daily limit applies to every call in a multi-task refresh instead of only the first
- **Privacy** — DB errors are redacted before logging/Sentry, `/privacy/export` now covers all seven previously missing user-data tables
- **Robustness** — race-safe create-if-missing for settings/conversations/Telegram links, bounded+replaced onboarding boundaries, fail-closed Telegram sender binding

## Security & privacy

- Every query scoped by session user id; ownership verified on all client-supplied ids
- Rate limits: AI 20/min, reads 300/min, writes 60/min (mutating methods only), webhook 30/min per chat
- Telegram: secret-token webhook, private-chat linking only, commands restricted to the linking sender, expiring one-time codes, counts-only notifications
- No third-party data flow without configured provider; local-first Ollama supported; full export + cascade delete

## Verification (all executed)

- `pnpm build` (Next.js type/config validation) 5/5 turbo tasks, 96 static pages
- `oxlint` 0 errors; `tsc -p apps/web/tsconfig.json --noEmit` 0; `oxfmt --check` clean on every changed file
- Unit tests: 5/5 turbo tasks, **0 cached** on the final run (billing 100, auth 27, ai 10, api 30, shared 63 - including the limiter `methods` scope and spoofable-header tests)
- Playwright journey E2E against the production build: **19/19**, repeatable across 3 consecutive runs, then **19/19 ×2 re-run on Next.js 16.4.6** (landing→login→Today NBA→Discover profile+match+compatibility→conversation+suggestions+memory→date plan + duplicate-plan 409 + state cleanup→settings→Arabic RTL + SSR locale regression) - `apps/web/tests/journey.mjs`
- Responsive probe at 320/375/1440 px on six dashboard routes: document overflow 0, breadcrumb present, no clipped control labels; RTL breadcrumb chevron measured `rotate: 180deg` on `/ar` and `none` on `/en`
- Login flow produces **0** `one-tap` requests in the production log (was 1–2 per login)
- DB migrations applied locally (Postgres 18 via docker compose)
- Independent reviewer (GO) + live QA bug-hunt (GO, 9/9) findings fixed: expired snoozes hidden from Today (were permanently un-actionable reminders), reply suggestion on an empty conversation now 400 (was an uncaught 500), privacy delete wrapped in one transaction, Telegram linking a chat already bound to another account now replies with guidance (was a 500 Telegram would retry), PUT /profile is a race-safe conflict-target upsert (migration 0021 dedupes + enforces one profile per user), Discover save toast only fires on success; ar common/billing/marketing chrome fully translated (227+87+121 strings, en↔ar key parity verified)

## Out of scope / limitations

- Chrome extension v1.3.3 is built from current source and installed unpacked in a dedicated profile (`Desktop\SWAY Extension (Chrome).cmd`); native app remains scaffold-only
- Billing checkout requires provider credentials; plan gating is config + naming only
- Telegram daily digest needs a scheduler; push notifications (mobile) not wired
- Rate limiting is in-memory (swap for Redis when multi-instance); a partial unique index for concurrent date-plan double-submit is deliberately deferred (needs a data-dedupe migration)
- Concurrent `/recommendations/refresh` calls can still create duplicate pending recommendations; legacy Telegram rows with null `telegram_user_id` need a backfill if any exist in production
- Upstream Base UI 1.7.0 React #418 hydration notice remains in production builds (`data-index` / prefixed `useId` on SSR); React recovers automatically and the E2E journey is unaffected - not fixed without a dependency upgrade or dropping SSR for those controls
- Heuristic fallback copy for some tasks is English-only for Arabic users (model-backed replies match conversation language)
