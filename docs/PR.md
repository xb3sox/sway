# SWAY — Personal AI Dating Companion

**Branch:** `feat/sway-product` (rebases cleanly onto `main`; origin `turbostarter/core` is read-only — push to your own remote to open the PR)

## Summary

Implements SWAY end to end on the existing Turbostarter architecture: brand identity, database schema, AI provider abstraction, API module, and the full B2C web product (onboarding → Today → Discover → Conversations → Dates → Settings), plus Arabic (RTL) localization and Telegram companion. No dating-platform automation — matches and conversations are user-imported, and every action is approval-gated by default.

## What's included

**Brand & design** — SWAY violet theme (oklch tokens, light/dark), S-mark logo + wordmark, SVG favicon.

**Database** (`packages/db/src/schema/sway.ts`, migrations 0016–0020) — 16 tables: dating profiles, preferences, boundaries, voice profiles, matches, conversations (unique per user+match), messages, match memories, AI recommendations, automation settings/permissions/rules, action logs (unique idempotency keys), date plans, feedback, AI usage (per-user daily metering), Telegram links (rotating expiring codes).

**AI layer** (`packages/ai`) — provider chain **Ollama (local) → OpenAI-compatible → deterministic heuristic fallback**, 9 Zod-validated tasks (analyze-profile, improve-bio, reply-suggestions, opener, invitation, ask-out-signal, compatibility, summarize, next-best-action), untrusted-content fencing, voice-learning via approved-draft samples, daily usage metering.

**API** (`/api/sway/*`) — profile, matches (+compatibility on import), conversations (messages, suggestions, summarize), recommendations (refresh/decide — transactional with idempotency arbitration), dates, memory, automation (Ask/Auto/Off + pause + per-action grants), privacy (export + typed-DELETE with full cascade), usage meter, Telegram webhook (secret header, sender-identity check, private-chat only, per-chat rate limit, expiring link codes).

**Web app** — conversational onboarding (<2 min, every question explains why, skippable); Today (Next Best Action with Approve/Edit/Skip/Remind + usage meter + engine badge); Discover (profile save/analyze/improve-bio, match import with shared-interest compatibility + reasons); Conversations (imported threads, inline AI suggestions in the user's voice, transparent memory); Dates (lifecycle proposed→accepted→confirmed/cancelled); SWAY settings (voice, boundaries, automation, memory editor, Telegram link, export/delete).

**i18n** — `ar` locale (RTL, Arabic typeface) alongside en/es; SWAY namespace fully translated en+ar.

**Marketing** — SWAY hero/FAQ/pricing copy; Free/Pro/Autopilot plan naming (en+ar); all starter-kit purchase links, fake testimonials/newsletter, store badges and upsell dialogs removed.

## Security & privacy

- Every query scoped by session user id; ownership verified on all client-supplied ids
- Rate limits: AI 20/min, reads 120/min, writes 60/min, webhook 30/min per chat
- Telegram: secret-token webhook, private-chat linking only, commands restricted to the linking sender, expiring one-time codes, counts-only notifications
- No third-party data flow without configured provider; local-first Ollama supported; full export + cascade delete

## Verification (all executed)

- `tsc --noEmit` clean for db / ai / api / i18n / ui-web / web
- `oxlint` 0 errors (1007 files); lefthook pre-commit format+lint pass
- Unit tests 38/38 (ai heuristics+language 10, api rate-limit/telegram/errors 28)
- Production build `pnpm build` 5/5 turbo tasks
- Playwright journey E2E against the production build: **15/15** (register→verify→onboarding→Today NBA→Discover profile+match+compatibility→conversation+suggestions+memory→date plan→settings→Arabic RTL) — `apps/web/tests/journey.mjs`
- DB migrations applied locally (Postgres 18 via docker compose)

## Out of scope / limitations

- Extension and native app are scaffolded by the monorepo but not implemented; the API is client-agnostic
- Billing checkout requires provider credentials; plan gating is config + naming only
- Telegram daily digest needs a scheduler; push notifications (mobile) not wired
- Rate limiting is in-memory (swap for Redis when multi-instance)
- Upstream Turbostarter React #418 hydration warning on auth pages (pre-existing; two client head-injection sources fixed)
- Heuristic fallback copy for some tasks is English-only for Arabic users (model-backed replies match conversation language)
