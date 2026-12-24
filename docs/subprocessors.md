# Sub-processors

Services that process personal data for YOVLO, taken from the code as of
2026-12-20 (issue #183). The public list is the "Who we share with" table in
the privacy policy
(`packages/cms/src/collections/legal/content/privacy-policy/{en,es,ar}.mdx`).
Change both together when a provider changes.

Filled by the owner on 2026-12-20: seller brngt, LLC; contact
`privacy@yovlo.co`; database Supabase; file storage Supabase Storage.

## Active

| Service                       | Provider                        | Personal data                                                                                                                        | When                                       | Evidence                                                                                                                                                                                                                                                                                                                                            | DPA                     |
| ----------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Web and API hosting           | Vercel                          | Every request to the website and `/api` (IP address, cookies, Cloud AI prompts in transit, sync payloads); logs                      | Always, for web and account use            | `.github/workflows/publish-web.yml` (`vercel build/deploy`), `docs/runbook.md`, `DECISIONS.md` (`x-vercel-ip-country`)                                                                                                                                                                                                                              | - [ ] Owner: accept DPA |
| Web analytics                 | Vercel Web Analytics            | Page views on the website, after measurement consent                                                                                 | Website visits                             | `packages/analytics/web/src/providers/index.tsx` exports `./vercel`; `packages/analytics/web/src/providers/vercel/index.tsx`                                                                                                                                                                                                                        | - [ ] Owner: accept DPA |
| Web error logging             | Vercel (runtime logs)           | Server errors with request path and method                                                                                           | On errors                                  | `packages/monitoring/web/src/providers/sentry/server.ts` always logs through `./log/server` ("errors go to the server log")                                                                                                                                                                                                                         | Covered by Vercel DPA   |
| Server failure alerts         | Sentry (Functional Software)    | Error type, scrubbed message, code location and route pattern. No request data, account, IP address, names, chats or email addresses | Server failures, once `SENTRY_DSN` is set  | `packages/monitoring/web/src/providers/server.ts` exports `./sentry/server`; `.../sentry/scrub.ts` rebuilds each event from allowed fields (tests: `sentry/test/`). Not in the browser: `providers/index.ts` exports `./log`                                                                                                                        | - [ ] Owner: accept DPA |
| Database                      | Supabase (Postgres)             | Users, sessions, plan, opt-in sync snapshot (`toSnapshot`), Cloud AI call times (`yovlo_draft_call`)                                 | With an account                            | `packages/db/src/server.ts` (`postgres(env.DATABASE_URL)`), `.github/workflows/publish-db.yml`, `packages/db/src/schema/yovlo.ts`. The host is a secret, not in code: owner names it                                                                                                                                                                | - [ ] Owner: accept DPA |
| File storage                  | Supabase Storage (S3 API)       | Profile pictures                                                                                                                     | Only on upload                             | `packages/storage/src/providers/index.ts` exports `./s3`; `packages/storage/src/providers/s3/env.ts` (`S3_ENDPOINT`); used by `packages/api/src/modules/user/router.ts`. Endpoint is a secret: owner names it                                                                                                                                       | - [ ] Owner: accept DPA |
| Transactional email           | Resend (SMTP only in local/e2e) | Email address, sign-in and account emails                                                                                            | Email sign-in, account mail                | `packages/email/src/providers/index.ts` exports `./resend-or-smtp`; `packages/email/src/providers/resend-or-smtp/env.ts` (`RESEND_API_KEY`; SMTP when `NODEMAILER_HOST` is set, i.e. Mailpit)                                                                                                                                                       | - [ ] Owner: accept DPA |
| Payments (web)                | Stripe                          | Name, email, billing address, card (held by Stripe), plan status                                                                     | Buying on the website                      | `packages/billing/web/src/providers/index.ts` exports `./stripe`; `DECISIONS.md` 2026-12-16                                                                                                                                                                                                                                                         | - [ ] Owner: accept DPA |
| Payments (mobile)             | RevenueCat                      | App user ID, purchase status                                                                                                         | Buying in the mobile app                   | `packages/billing/mobile/src/providers/index.ts` exports `./revenuecat`                                                                                                                                                                                                                                                                             | - [ ] Owner: accept DPA |
| YOVLO Cloud AI                | OpenAI                          | Draft prompts: match names, profile text, chat messages, notes, date plans, the user's profile and style. No photos                  | Only with Cloud AI opted in on a paid plan | `packages/api/src/modules/yovlo/router.ts` (`/draft`, `openai.responses(env.YOVLO_DRAFT_MODEL)`); `apps/extension/src/modules/yovlo/lib/llm.ts` (`runNetwork`, `hasCloudConsent`); `apps/extension/src/modules/yovlo/lib/ai.ts` (`describePhoto` skips `cloud`)                                                                                     | - [ ] Owner: accept DPA |
| Usage stats and crash reports | PostHog (EU cloud, Frankfurt)   | Events, counts, error reports; account ID if signed in. No names, chats or photos                                                    | Only with "Help improve YOVLO" on          | `packages/analytics/extension/src/providers/index.ts` and `packages/monitoring/extension/src/providers/index.ts` export `./posthog`; `.../posthog/env.ts` default `https://eu.i.posthog.com`; consent gate `packages/analytics/extension/src/providers/data-collection.ts`; mobile: `packages/{analytics,monitoring}/mobile/src/providers/index.ts` | - [ ] Owner: accept DPA |

## Not sub-processors

- **Sign in with Apple, Google, GitHub** (`packages/auth/src/server.ts`,
  `socialProviders`): identity providers acting under their own terms.
- **AI the user adds with their own key** (OpenAI, Gemini, Groq, Cerebras and
  others in `apps/extension/src/modules/yovlo/lib/providers.ts`): the user's
  own account and contract; YOVLO's server is not in the path.
- **Local AI** (built-in browser AI, Ollama, LM Studio): nothing leaves the
  device.

## In code but not active

Alternative providers ship with the starter but are not exported, so they
receive nothing: Sentry in the browser, extension and mobile app
(`packages/monitoring/*/src/providers/sentry/index.ts`),
Google Analytics, Mixpanel, Plausible, Umami, OpenPanel, Vemetric, PostHog on
web, Lemon Squeezy, Polar, Dodo Payments, Mailgun, Postmark, Plunk, SendGrid,
GrowthBook (flags use `in-memory`: `packages/flags/*/src/providers/index.ts`).

## Owner checklist

- [ ] Name Sentry in the privacy policy (en, es, ar) before `SENTRY_DSN` is set
      in production (#360).
- [x] Name the seller, contact, database and file storage providers in the
      privacy policy (en, es, ar) and here (#184; owner, 2026-12-20).
- [ ] Accept each DPA above (most are click-through in the provider's
      dashboard) and note the date here.
- [ ] Confirm OpenAI API retention for Cloud AI (see `docs/dpia.md`, risk R3).
- [x] Confirm PostHog region: EU cloud (owner, 2026-12-20)
