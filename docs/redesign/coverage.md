# Coverage

Status: **done** (redesigned and checked), **token** (new colours, type and radius only; layout
unchanged, not individually reviewed unless noted), **none** (untouched by this work).

## Side panel (`apps/extension`)

| Surface                           | File                                                                     | Status | Notes                                                                                                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell, header, tab bar            | `modules/yovlo/app.tsx`                                                  | done   | Fits 320 px; three tabs, Matches and Insights open from Today                                                                                                                                                                           |
| Today                             | `screens/today.tsx`                                                      | done   | One next move, then the rest, next date, mode, tools                                                                                                                                                                                    |
| Chat and suggested reply          | `screens/chat.tsx`                                                       | done   | One editable reply; header, bubbles and Memory tab second pass (#285)                                                                                                                                                                   |
| Chats list                        | `screens/chats.tsx`, `lib/chat-list.ts`                                  | done   | Name search (accents and Arabic letter forms ignored), filters with counts, no-results state, search and filter kept when a chat opens; keyboard list movement not built                                                                |
| Matches                           | `screens/matches.tsx`, `lib/matches-view.ts`                             | done   | Openers ready first as cards with the draft and "Review and send" (opens the chat, sends nothing); others as rows                                                                                                                       |
| Dates                             | `screens/dates.tsx`, `lib/dates-view.ts`                                 | done   | Next date featured with how soon it is; pending and undated dates under "Needs a step" with one main action                                                                                                                             |
| Plan a date                       | `screens/plan-date.tsx`, `lib/plan-view.ts`                              | done   | Who, what, when, where, a read-back summary, one main button; nothing stored or sent differently                                                                                                                                        |
| Insights                          | `screens/insights.tsx`, `lib/insights-view.ts`                           | done   | Reply rate as the headline, three small stats, day-labelled chart with a text alternative                                                                                                                                               |
| Settings (goal, me, safety, app)  | `screens/settings.tsx`, `panel/{ai-setup,account,sites,prefs,taste}.tsx` | done   | Tabs scroll inside themselves, danger zone set apart, inner cards wrap at 320 px, keys and addresses stay left-to-right; presentation only. Chip remove buttons 24 px with a 44 px hit area, "works" text uses the success token (#304) |
| First run, disclosure, consent    | `screens/first-run.tsx`, `panel/disclosure.tsx`                          | done   | Clearer progress, value points, 44 px actions that wrap; presentation only, gating unchanged. A visible reason sits under the disabled "Get started" (#304)                                                                             |
| Autopilot hold and paused banners | `panel/auto-hold.tsx`, `auto-paused.tsx`                                 | done   | Flat cards with icon chip, countdown bar and full-width Cancel; paused card in danger tone with words and icon. Captured 320 and 400 px, light and dark, en and ar (`e2e/specs/banners.smoke.spec.ts`, #304)                            |
| Options page                      | `app/options`                                                            | done   | Centred column, logo header (#286)                                                                                                                                                                                                      |
| Popup                             | none exists                                                              | n/a    |                                                                                                                                                                                                                                         |
| Store art                         | `store-assets/`                                                          | done   | Light art, real captures, English, Spanish and Arabic (#293, #363)                                                                                                                                                                      |

## Website (`apps/web`, marketing)

| Route                                                     | Status | Notes                                                                                                                                       |
| --------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `/` hero                                                  | done   | Photograph, line, reply card, new headline                                                                                                  |
| `/` product band                                          | done   | Browser frame demo on a peach ground                                                                                                        |
| `/` how it works, features, privacy, limits, FAQ, closing | done   | Hero scale and tints; new date-planning section (#288)                                                                                      |
| `/pricing`                                                | done   | Page shell, one h1 (screen-reader only), captured en and ar (#299)                                                                          |
| `/safety`                                                 | done   | Peach icon chips, captured en and ar (#299)                                                                                                 |
| `/contact`, `/blog`, `/blog/[slug]`, `/legal/[slug]`      | done   | One h1, blog empty state, RTL fixes, skip link, 44 px header and footer targets (#299). `/blog/[slug]`, `/welcome`, `/goodbye` not captured |
| `/waitlist`                                               | done   | Inside the marketing chrome now (skip link, header, footer); gradient removed; labelled field; inline success (#303)                        |
| Header, footer                                            | done   | Solid bar, 1 px border, 64 px; links inline from 768 px; 44 px targets; footer two columns, non-affiliation line, language select (#303)    |

## Auth, dashboard, admin

| Routes                                                            | Status | Notes                                                                                                                                                               |
| ----------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/auth/login`                                                     | done   | Flat panel, 44 px links (#289)                                                                                                                                      |
| `/auth/register`, `/auth/join`, `/auth/password/*`, `/auth/error` | done   | Register captured; the rest not captured (#289)                                                                                                                     |
| `/auth/error`, `/auth/delete-account`, `/auth/deleted`            | done   | Emailed links that no longer work (#356): the reason and "Send a new link". Captured at 390, 768 and 1440 px, light and dark, en and ar                             |
| `/dashboard`, `/dashboard/settings/*`                             | done   | Viewed signed in on localhost (en 1280, ar 390); axe critical and serious 0 after fixes. The old product dashboard route (#289) was not viewed; it no longer exists |
| `/dashboard/[organization]/*`                                     | done   | Viewed signed in; empty state replaces template charts; org name field bug fixed; members page: 0 axe issues (tab trigger text contrast, #305)                      |
| `/admin/*`                                                        | done   | Viewed signed in; names on icon buttons and table headers. Sessions list pages server-side with rows-per-page; axe 0 (#305)                                         |

## Email (`packages/email`)

| Templates                             | Status                                                                                             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| auth (7), contact form, lifecycle (5) | done: fixed palette, wrapping button, right-to-left body; two templates rendered and viewed (#287) |

## Mobile app (`apps/mobile`)

Out of scope.
