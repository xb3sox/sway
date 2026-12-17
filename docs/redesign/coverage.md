# Coverage

Status: **done** (redesigned and checked), **token** (new colours, type and radius only; layout
unchanged, not individually reviewed unless noted), **none** (untouched by this work).

## Side panel (`apps/extension`)

| Surface                           | File                                                                     | Status | Notes                                                                                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell, header, tab bar            | `modules/sway/app.tsx`                                                   | done   | Fits 320 px; five tabs kept                                                                                                                                                                               |
| Today                             | `screens/today.tsx`                                                      | done   | One next move, then the rest, next date, mode, tools                                                                                                                                                      |
| Chat and suggested reply          | `screens/chat.tsx`                                                       | done   | One editable reply, others on demand; an auto-draft never replaces typed text                                                                                                                             |
| Chats list                        | `screens/chats.tsx`, `lib/chat-list.ts`                                  | done   | Name search (accents and Arabic letter forms ignored), filters with counts, no-results state, search and filter kept when a chat opens; keyboard list movement not built                                  |
| Matches                           | `screens/matches.tsx`, `lib/matches-view.ts`                             | done   | Openers ready first as cards with the draft and "Review and send" (opens the chat, sends nothing); others as rows                                                                                         |
| Dates                             | `screens/dates.tsx`, `lib/dates-view.ts`                                 | done   | Next date featured with how soon it is; pending and undated dates under "Needs a step" with one main action                                                                                               |
| Plan a date                       | `screens/plan-date.tsx`, `lib/plan-view.ts`                              | done   | Who, what, when, where, a read-back summary, one main button; nothing stored or sent differently                                                                                                          |
| Insights                          | `screens/insights.tsx`, `lib/insights-view.ts`                           | done   | Reply rate as the headline, three small stats, day-labelled chart with a text alternative                                                                                                                 |
| Settings (goal, me, safety, app)  | `screens/settings.tsx`, `panel/{ai-setup,account,sites,prefs,taste}.tsx` | done   | Tabs scroll inside themselves, danger zone set apart, inner cards wrap at 320 px, keys and addresses stay left-to-right; presentation only. Open: 24 px remove buttons in chips, green status text colour |
| First run, disclosure, consent    | `screens/first-run.tsx`, `panel/disclosure.tsx`                          | done   | Clearer progress, value points, 44 px actions that wrap; presentation only, gating unchanged. Open: no visible reason next to the disabled "Get started"                                                  |
| Autopilot hold and paused banners | `panel/auto-hold.tsx`, `auto-paused.tsx`                                 | token  | Not captured                                                                                                                                                                                              |
| Options page                      | `app/options`                                                            | token  | Not captured                                                                                                                                                                                              |
| Popup                             | none exists                                                              | n/a    |                                                                                                                                                                                                           |
| Store art                         | `store-assets/`                                                          | token  | Font path updated; PNGs not re-rendered                                                                                                                                                                   |

## Website (`apps/web`, marketing)

| Route                                                                        | Status | Notes                                      |
| ---------------------------------------------------------------------------- | ------ | ------------------------------------------ |
| `/` hero                                                                     | done   | Photograph, line, reply card, new headline |
| `/` product band                                                             | done   | Browser frame demo on a peach ground       |
| `/` how it works, features, privacy, limits, FAQ, closing                    | token  | Captured                                   |
| `/pricing`                                                                   | token  | Captured                                   |
| `/safety`                                                                    | token  | Captured                                   |
| `/contact`, `/welcome`, `/goodbye`, `/blog`, `/blog/[slug]`, `/legal/[slug]` | token  | Not captured                               |
| `/waitlist`                                                                  | token  | Captured (dark)                            |
| Header, footer                                                               | token  |                                            |

## Auth, dashboard, admin

| Routes                                                            | Status | Notes                                    |
| ----------------------------------------------------------------- | ------ | ---------------------------------------- |
| `/auth/login`                                                     | token  | Captured                                 |
| `/auth/register`, `/auth/join`, `/auth/password/*`, `/auth/error` | token  | Not captured                             |
| `/dashboard`, `/dashboard/sway`, `/dashboard/settings/*`          | token  | Not captured (needs a signed-in session) |
| `/dashboard/[organization]/*`                                     | token  | Not captured                             |
| `/admin/*`                                                        | token  | Not captured                             |

## Email (`packages/email`)

| Templates                             | Status                         |
| ------------------------------------- | ------------------------------ |
| auth (7), contact form, lifecycle (5) | none: not checked in this pass |

## Mobile app (`apps/mobile`)

Out of scope.
