# Sub-processors

Services that process personal data for YOVLO, taken from the code as of
2026-12-20 (issue #183). The public list is the "Who we share with" table in
the privacy policy
(`packages/cms/src/collections/legal/content/privacy-policy/{en,es,ar}.mdx`).
Change both together when a provider changes.

Placeholders the owner fills (#184): `[LEGAL ENTITY]`, `privacy@[DOMAIN]`,
`[DATABASE PROVIDER]`, `[STORAGE PROVIDER]`. Find them with
`grep -rn "\[LEGAL ENTITY\]\|\[DOMAIN\]\|\[DATABASE PROVIDER\]\|\[STORAGE PROVIDER\]" packages/cms docs`.

## Active

| Service                       | Provider                             | Personal data                                                                                                       | When                                       | Evidence                                                                                                                                                                                                                                                                                                                                            | DPA                     |
| ----------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Web and API hosting           | Vercel                               | Every request to the website and `/api` (IP address, cookies, Cloud AI prompts in transit, sync payloads); logs     | Always, for web and account use            | `.github/workflows/publish-web.yml` (`vercel build/deploy`), `docs/runbook.md`, `DECISIONS.md` (`x-vercel-ip-country`)                                                                                                                                                                                                                              | - [ ] Owner: accept DPA |
| Web analytics                 | Vercel Web Analytics, Speed Insights | Page views and page speed (Core Web Vitals) on the website, after measurement consent                               | Website visits                             | `packages/analytics/web/src/providers/index.tsx` exports `./vercel`; `packages/analytics/web/src/providers/vercel/index.tsx`; `apps/web/src/lib/providers/analytics.tsx` (Speed Insights)                                                                                                                                                           | - [ ] Owner: accept DPA |
| Web error logging             | Vercel (runtime logs)                | Server errors with request path and method                                                                          | On errors                                  | `packages/monitoring/web/src/providers/index.ts` exports `./log`; `packages/monitoring/web/src/providers/log/server.ts` ("errors go to the server log")                                                                                                                                                                                             | Covered by Vercel DPA   |
| Database                      | Supabase (Postgres)                  | Users, sessions, plan, opt-in sync snapshot (`toSnapshot`), Cloud AI call times (`sway_draft_call`)                 | With an account                            | `packages/db/src/server.ts` (`postgres(env.DATABASE_URL)`), `.github/workflows/publish-db.yml`, `packages/db/src/schema/sway.ts`. The host is a secret, not in code: owner names it                                                                                                                                                                 | - [ ] Owner: accept DPA |
| File storage                  | `[STORAGE PROVIDER]` (S3 API)        | Profile pictures                                                                                                    | Only on upload                             | `packages/storage/src/providers/index.ts` exports `./s3`; `packages/storage/src/providers/s3/env.ts` (`S3_ENDPOINT`); used by `packages/api/src/modules/user/router.ts`. Endpoint is a secret: owner names it                                                                                                                                       | - [ ] Owner: accept DPA |
| Transactional email           | Resend (SMTP only in local/e2e)      | Email address, sign-in and account emails                                                                           | Email sign-in, account mail                | `packages/email/src/providers/index.ts` exports `./resend-or-smtp`; `packages/email/src/providers/resend-or-smtp/env.ts` (`RESEND_API_KEY`; SMTP when `NODEMAILER_HOST` is set, i.e. Mailpit)                                                                                                                                                       | - [ ] Owner: accept DPA |
| Payments (web)                | Stripe                               | Name, email, billing address, card (held by Stripe), plan status                                                    | Buying on the website                      | `packages/billing/web/src/providers/index.ts` exports `./stripe`; `DECISIONS.md` 2026-12-16                                                                                                                                                                                                                                                         | - [ ] Owner: accept DPA |
| Payments (mobile)             | RevenueCat                           | App user ID, purchase status                                                                                        | Buying in the mobile app                   | `packages/billing/mobile/src/providers/index.ts` exports `./revenuecat`                                                                                                                                                                                                                                                                             | - [ ] Owner: accept DPA |
| YOVLO Cloud AI                | OpenAI                               | Draft prompts: match names, profile text, chat messages, notes, date plans, the user's profile and style. No photos | Only with Cloud AI opted in on a paid plan | `packages/api/src/modules/sway/router.ts` (`/draft`, `openai.responses(env.SWAY_DRAFT_MODEL)`); `apps/extension/src/modules/sway/lib/llm.ts` (`runNetwork`, `hasCloudConsent`); `apps/extension/src/modules/sway/lib/ai.ts` (`describePhoto` skips `cloud`)                                                                                         | - [ ] Owner: accept DPA |
| Mobile AI chat (template)     | OpenAI                               | Chat messages typed in the mobile AI screen                                                                         | Mobile app AI screen                       | `packages/api/src/modules/ai/router.ts` (`/ai/chat`), `apps/mobile/src/app/dashboard/(user)/ai.tsx`                                                                                                                                                                                                                                                 | Same OpenAI DPA         |
| Usage stats and crash reports | PostHog (US cloud by default)        | Events, counts, error reports; account ID if signed in. No names, chats or photos                                   | Only with "Help improve YOVLO" on          | `packages/analytics/extension/src/providers/index.ts` and `packages/monitoring/extension/src/providers/index.ts` export `./posthog`; `.../posthog/env.ts` default `https://us.i.posthog.com`; consent gate `packages/analytics/extension/src/providers/data-collection.ts`; mobile: `packages/{analytics,monitoring}/mobile/src/providers/index.ts` | - [ ] Owner: accept DPA |

## Not sub-processors

- **Sign in with Apple, Google, GitHub** (`packages/auth/src/server.ts`,
  `socialProviders`): identity providers acting under their own terms.
- **AI the user adds with their own key** (OpenAI, Gemini, Groq, Cerebras and
  others in `apps/extension/src/modules/sway/lib/providers.ts`): the user's
  own account and contract; YOVLO's server is not in the path.
- **Local AI** (built-in browser AI, Ollama, LM Studio): nothing leaves the
  device.

## In code but not active

Alternative providers ship with the starter but are not exported, so they
receive nothing: Sentry (`packages/monitoring/*/src/providers/sentry`),
Google Analytics, Mixpanel, Plausible, Umami, OpenPanel, Vemetric, PostHog on
web, Lemon Squeezy, Polar, Dodo Payments, Mailgun, Postmark, Plunk, SendGrid,
GrowthBook (flags use `in-memory`: `packages/flags/*/src/providers/index.ts`).
`docs/runbook.md` still says to check "Sentry (draft errors)"; web errors go
to Vercel logs today.

## Owner checklist

- [ ] Fill `[LEGAL ENTITY]`, `privacy@[DOMAIN]`, `[DATABASE PROVIDER]`,
      `[STORAGE PROVIDER]` in the privacy policy (en, es, ar) and here (#184).
- [ ] Accept each DPA above (most are click-through in the provider's
      dashboard) and note the date here.
- [ ] Confirm OpenAI API retention for Cloud AI (see `docs/dpia.md`, risk R3).
- [ ] Confirm PostHog region (US default) matches the policy and transfers
      section.
