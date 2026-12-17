# Coverage

Status: **done** (redesigned and checked), **token** (new colours, type and radius only; layout
unchanged, not individually reviewed unless noted), **none** (untouched by this work).

## Side panel (`apps/extension`)

| Surface                           | File                                     | Status | Notes                                                                                                                                                                    |
| --------------------------------- | ---------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Shell, header, tab bar            | `modules/sway/app.tsx`                   | done   | Fits 320 px; five tabs kept                                                                                                                                              |
| Today                             | `screens/today.tsx`                      | done   | One next move, then the rest, next date, mode, tools                                                                                                                     |
| Chat and suggested reply          | `screens/chat.tsx`                       | done   | One editable reply, others on demand; an auto-draft never replaces typed text                                                                                            |
| Chats list                        | `screens/chats.tsx`, `lib/chat-list.ts`  | done   | Name search (accents and Arabic letter forms ignored), filters with counts, no-results state, search and filter kept when a chat opens; keyboard list movement not built |
| Matches                           | `screens/matches.tsx`                    | token  | Captured                                                                                                                                                                 |
| Dates                             | `screens/dates.tsx`                      | token  | Captured                                                                                                                                                                 |
| Plan a date                       | `screens/plan-date.tsx`                  | token  | Not captured                                                                                                                                                             |
| Insights                          | `screens/insights.tsx`                   | token  | Captured                                                                                                                                                                 |
| Settings (goal, me, safety, app)  | `screens/settings.tsx`                   | token  | Not captured                                                                                                                                                             |
| First run, disclosure, consent    | `screens/first-run.tsx`, `panel/*`       | token  | Not captured                                                                                                                                                             |
| Autopilot hold and paused banners | `panel/auto-hold.tsx`, `auto-paused.tsx` | token  | Not captured                                                                                                                                                             |
| Options page                      | `app/options`                            | token  | Not captured                                                                                                                                                             |
| Popup                             | none exists                              | n/a    |                                                                                                                                                                          |
| Store art                         | `store-assets/`                          | token  | Font path updated; PNGs not re-rendered                                                                                                                                  |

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
