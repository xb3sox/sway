# Verification

Only what was actually run. Anything not listed was not checked.

## Run on 2026-12-16 and 2026-12-17

| Check                                                                                                                 | Result                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test`                                                             | Pass (see the pull request for the last run)                                                                                                                                                                                     |
| `pnpm audit:deps`                                                                                                     | **Fails**: one critical Vite advisory (8.2.0 to 8.2.5), reached through the auth package's test tooling. This work does not touch Vite in the lockfile. Tracked in its own issue                                                 |
| DESIGN.md token table matches the theme (`design-md.test.ts`)                                                         | Pass                                                                                                                                                                                                                             |
| Reply box rules (`reply-box.test.ts`, 11 cases)                                                                       | A draft that arrives by itself never replaces typed or changed text; each request replaces once; a sent edit is cleared                                                                                                          |
| axe, WCAG 2.2 AA, panel: 6 screens × light, dark × English, Arabic at 320, 380, 480 px (`capture.cjs --matrix --axe`) | 0 violations in 72 views                                                                                                                                                                                                         |
| Panel captures: Today, Matches, Chats, Chat, Dates, Insights × light, dark × English, Arabic × 320, 380, 480 px       | 72 images in `screens/after/panel/`; fictional demo data                                                                                                                                                                         |
| Panel at 320 px                                                                                                       | No sideways scroll; Send stays inside its card; every chat name visible                                                                                                                                                          |
| Sideways overflow, home page at 360, 390, 768, 1024, 1920 px × English, Arabic, Spanish                               | None in 15 loads                                                                                                                                                                                                                 |
| Website captures (8)                                                                                                  | `screens/after/web-*.jpg`: home light, dark, Arabic, 390 px; pricing; safety; login; waitlist                                                                                                                                    |
| Lighthouse accessibility, home, desktop light and dark snapshot (run before the tint and heading changes)             | 100 and 100                                                                                                                                                                                                                      |
| Contrast, computed from token values                                                                                  | Action text on white 5.8:1, on porcelain 5.5:1; primary on its 10% tint 4.7:1 or better in light, 5.6:1 or better in dark; primary on the opaque peach fill 4.7:1 in both; success and danger on their 15% tints 4.7:1 or better |
| Reduced motion (previous landing pass, same loop code)                                                                | Demos start paused, swaps are instant                                                                                                                                                                                            |

Lighthouse reports one console error for signed-out visitors (a 401 on the session call). It
predates this work.

## Not run

- Panel end-to-end smoke tests: the local run needs a database that this checkout does not
  have, and CI has not run them either. Workflows match base branches with `*`, which does
  not match a name with a slash, so nothing but the Vercel preview runs on this stacked pull
  request until it targets `main`.
- Spanish, beyond the home hero at 1920 px. Keys exist and are covered by the copy test.
- Panel at short heights (below 600 px) and at 360 and 400 px exactly.
- Website sections below the hero at 768, 1024 and 1920 px; 200% zoom; forced colours; a
  screen reader pass.
- Core Web Vitals on a production build. The numbers above come from a development server.
- Keyboard walk-through of the new Today card and the options disclosure (both are native
  buttons).
- Settings, first run, plan a date, options page, dashboard, admin, emails: not captured.
- Slice #273 (Chats search, panel motion): axe 0 violations in 108 views (9 states × light, dark ×
  English, Arabic × 320, 380, 480 px, reduced motion on so frames are still). With motion on, the
  screen ran `yovlo-enter-tab` on a tab change and `yovlo-enter-forward` on opening a chat in all four
  theme and language pairs; with reduced motion, none. The back animation, draft fade, send check,
  and press feedback were not observed in a browser. Scroll restore: list at 150 px, open a chat, back, still 150 px (4 runs, 320 × 480). Shots in `screens/after/chats/`.
- Slice #275 (Dates, Matches, Insights, Settings): axe 0 violations in 156 views (13 states × light,
  dark × English, Arabic × 320, 380, 480 px), after fixing two contrast failures the scan found
  (Settings tab labels 4.25:1, Matches count line 3.73:1). Viewed at 320 px: Dates and Insights in
  English light, Matches in Arabic dark, Settings app tab in Arabic light. Not viewed: the other
  theme and language pairs, Spanish, the Settings confirm step. Known: the AI status row in Settings
  wraps tightly in Arabic at 320 px. Shots in `screens/after/screens/`.
- Slice #278 (onboarding, plan-date, Settings inner cards): axe 0 violations in 252 views (21 states,
  now with the seven onboarding steps on empty storage and the plan screen, × light, dark × English,
  Arabic × 320, 380, 480 px). Viewed at 320 px: plan (en light), onboarding step 1 (ar dark) and
  step 7 (en light), Settings app tab (ar light). The end-to-end specs were read against the new
  markup; one clash was found and fixed (a second "Day not set" text would have failed
  `dates.smoke`). They were not run.
- Walkthrough recordings and motion demos: none made.

## Run on 2026-12-17, wave 4 (#285 to #289, #291, #293)

- Production build of `web` (`next build`): passes on `main` after the nine merges and again with
  all wave 4 work. Before this, no build had run on those changes: CI's required check runs no
  build and the Vercel build fails on a missing `STRIPE_WEBHOOK_SECRET`.
- End-to-end in CI, started by hand on `main`: extension (Chrome) passed; web passed in Firefox and
  Safari, and in Chrome with one flaky test (mobile menu, passed on retry). On the wave 4 pull
  requests that test failed three times in a row in Chrome; #291 makes it wait for hydration.
- Panel: axe 0 violations in 100 views at 320 px (25 states, now with the filled and empty Memory tab
  and the options page, x light, dark x English, Arabic) and in 96 views at 480 px before the last
  fixes. Viewed at 320 px: chat and both Memory states in English light and Arabic dark; options in
  Arabic dark.
- Website: `/en` at 1280 and 390 px and `/ar` at 390 px dark: one h1, no horizontal overflow. Login
  and register viewed. Dashboard and admin pages not viewed (they need a signed-in user).
- Emails: magic-link and welcome rendered to HTML in English and Arabic and viewed at 700 and
  390 px. No real mail client was used and nothing was sent.
- Lighthouse, local lab data on the production build (not field data; INP not measured):

  | Page                   | Performance | LCP   | CLS   | TBT    | Accessibility |
  | ---------------------- | ----------- | ----- | ----- | ------ | ------------- |
  | `/en` desktop          | 98          | 1.0 s | 0     | 20 ms  | 100           |
  | `/en` phone            | 67          | 5.1 s | 0     | 510 ms | 100           |
  | `/ar` phone            | 65          | 5.6 s | 0.042 | 520 ms | 100           |
  | `/en/auth/login` phone | 59          | 7.4 s | 0     | 450 ms | 100           |

  Phone LCP misses the 2.5 s target. The hero photo loads early; the delay is script work on the
  main thread (#290).

- Codex on the combined wave 4 work: no P1; five P2 and two P3, all fixed. No second pass.
- Spanish: `/es` at 1280 and 390 px has no horizontal overflow and no clipped headings or buttons
  (measured); the copy was not read.
- One recording: a scroll through `/en` at 1280 px with motion on. No panel recording.
- Mobile end-to-end (iOS, Android) fails at the app build step on pull requests; it was not run on
  `main`, so whether it is new is unknown.
- Still not done: Spanish copy review, a keyboard walkthrough, a screen reader pass, recordings and motion
  demos, real mail clients.

## Run on 2026-12-18, wave 5 (#298, #299, #301, #302)

- Phone speed (#302), Lighthouse 13.9 mobile, production build, median of 5 interleaved runs:

  | Page             | LCP before | LCP after | TBT before | TBT after |
  | ---------------- | ---------- | --------- | ---------- | --------- |
  | `/en`            | 6.2 s      | 2.2 s     | 501 ms     | 988 ms    |
  | `/ar`            | 5.5 s      | 1.8 s     | 1123 ms    | 940 ms    |
  | `/en/auth/login` | 7.6 s      | 5.8 s     | 383 ms     | 302 ms    |

  Cause: the flags provider mounted after hydration and made React rebuild the page. Login still
  misses 2.5 s (the consent banner is the LCP element). The `/en` TBT rise looks like a headless
  software-rendering effect; not proven, not checked on a real phone.

- Panel target size (#301), measured at 320 px in en and ar, 20 screens each: controls under 44 px
  went from 376 of 650 to 15 (11 on the chat screen, 4 slider thumbs). axe: 0 violations in 84 views
  at 320 px and at 480 px. Extension tests 530 of 530.
- Chats keyboard (#301): arrow keys, Home, End, one tab stop; run in the built panel in en and ar;
  10 unit tests.
- Marketing routes (#299): 18 captures (6 routes; en 1280, en 360, ar 360): one h1 each, no
  horizontal overflow, tab order starts at the skip link. Local captures used the default theme
  colour, so colour was not judged.
- Spanish (#298): script diff of es against en: 0 missing keys, 0 placeholder mismatches. Panel and
  marketing strings read by eye; admin, billing, email, dashboard only by script.
- Recordings: landing scroll at 1280 px and a 24 s panel walk-through at 400 px, both with motion on.
- Codex: #299 1 finding fixed, #301 1 finding fixed (second commit not reviewed), #302 none, #255 5
  findings fixed.
- Still not done: screen reader pass, real mail clients, real phone, mobile end-to-end.

## Known limits

- The line motif is drawn for the hero only; no reusable variants yet.
- Reply edits: a new draft the user asks for (Regenerate, a mood, an ask) replaces the box.
  Text typed in the box is not kept when the user leaves the chat and comes back. A send
  that is cancelled or fails leaves that text unprotected until the user types again.
- axe ran on the six tab and chat screens only. Onboarding and Settings, where a selected
  card holds a pill, were fixed by calculation (opaque pill fill) and not scanned locally.
- Existing components still use literal durations instead of the motion tokens.
- Store screenshots and promotional art are not re-rendered in the new palette.
- `table.jpg` (date planning photograph) is in the repository but not yet used on a page.
