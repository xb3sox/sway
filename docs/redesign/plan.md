# Redesign plan

Tracking issue: #269. Design system source: [`DESIGN.md`](../../DESIGN.md). Status per
surface: [`coverage.md`](coverage.md). Evidence: [`verification.md`](verification.md).

## Direction

Modern chemistry hybrid, as one system:

- **Lead (about 60%)**: warm porcelain and persimmon, bold contemporary type (Plus Jakarta
  Sans), comfortable density, one main action per context.
- **Emotion (about 25%)**: editorial photographs of adults and one connecting line. Website
  only. The panel stays operational.
- **Precision (about 15%)**: dark mode is the same system on obsidian, quiet and exact.

Only the "Editorial romance" board reached this work. Palette and type come from the written
brief; the board supplied the photography and the line idea, not its burgundy or its serif
headlines.

## Decisions

| Decision                                                                        | Why                                                                |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Name stays YOVLO, logo untouched                                                | Brand rule; the boards use a concept name                          |
| Action colour is a deeper persimmon (`#BC3209`), vivid `#FA5425` is for artwork | White on `#FA5425` is 3.3:1                                        |
| One Latin family, one italic accent word on the website                         | Restraint; fewer font files                                        |
| Panel keeps five tabs (now three, see `DESIGN.md`)                              | Smoke tests and users rely on them; no evidence yet for four       |
| Photos are generated illustrations, labelled in alt text                        | No real users or testimonials exist                                |
| CTAs keep the store-or-waitlist logic                                           | No store listing is live                                           |
| No "S" letterform                                                               | The product is YOVLO; the line stands for connection, not a letter |

## Phases

| #   | Phase                            | State                                                                                                                                    |
| --- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Audit and baseline               | Done: [`audit.md`](audit.md), `screens/before/`                                                                                          |
| 2   | Plan                             | This file                                                                                                                                |
| 3   | Tokens and shared foundations    | Done                                                                                                                                     |
| 4   | Motion foundations               | Tokens and rules done ([`DESIGN.md`](../../DESIGN.md#motion)); panel screen transitions, draft swap, send check and press feedback built |
| 5   | Today, Chats, reply              | Today, reply and Chats list search done                                                                                                  |
| 6   | Rest of the panel                | Token-only                                                                                                                               |
| 7   | Marketing site                   | Hero and product band done; other sections token-only                                                                                    |
| 8   | Dashboard, auth, admin, emails   | Token-only; emails not started                                                                                                           |
| 9   | Localisation and responsive pass | Partial (see verification)                                                                                                               |
| 10  | Independent review               | Codex review of the branch (result in the pull request); no design review by a person yet                                                |

## Next, in order

1. Login page LCP (consent banner is the LCP element) and billing imports that pull zod and drizzle
   into the home page (#290, after #254 and #255).
2. Chat screen targets under 44 px (after #285); shared-element list-to-chat motion.
3. Arabic for the dashboard and admin strings that are still English (after #289).
4. Shared `packages/ui` button and input height (40 px) and slider thumbs.
5. Screen reader pass, real mail clients, real phone check.

## Beta usability iteration (2026-12-23)

Scope: extension and web app, building on the existing shared shadcn `base-vega` system. No second component/animation library or paid registry is needed.

1. **Foundations:** shared Base UI direction provider, document-level RTL for portals; use logical CSS for select values, item padding and check indicator. Keep existing theme and brand.
2. **Extension:** keep Today/Chats/Dates as the primary navigation. Make the next action readable on narrow panels, keep onboarding and planner draft controls visible, label remote disablement separately from a Tinder change, and describe privacy as local by default. Show browser AI availability without claiming a completed test; Test follows the configured chain. Add Arabic prompt/quality checks and complete the Spanish insights copy.
3. **Web:** correct FAQ pricing navigation; use configured store listings or beta waitlist on acquisition pages, not the dashboard as an install dead-end. In the personal dashboard, prioritize sync status, date goal and upcoming dates, then insights. Remove the organization chooser for personal-only accounts. Use one three-metric strip integrated with the responsive activity chart, prioritizing the goal and upcoming dates on mobile.
4. **Verification:** typechecks, production builds, unit regression, full Chromium extension and website journeys, synthetic authenticated snapshots, EN/AR/ES and light/dark, popup keyboard and layout checks. No live Tinder writes, new cloud AI calls, payment, public deployment or account data changes. Live on-device Arabic output quality and store/end-user acceptance must still be evaluated with a consenting real beta group.

## Approved personal dashboard and settings design

- Compact 94px navigation rail with labeled Overview, Settings, and Support; mobile bottom navigation, account menu and theme access. Organization switching remains available when relevant.
- Goal and upcoming dates lead on mobile; the chart and metric strip share one card. Sync freshness remains visible beside the primary action, and mobile chart filters and labels use the available width.
- Settings opens in a responsive Base UI dialog with General, Security, and Billing tabs; existing per-form saves, confirmations and provider-specific billing actions remain. Direct Settings URLs and portal return routes remain usable. No backend permissions, billing, payment or account-deletion logic changed.

- Closing settings with unsubmitted name, email or password edits now prompts the user to keep editing or discard. Tab switching retains drafts, and changing the locale is disabled while a tracked draft or save is pending. No credentials or draft contents are written to storage.
- Local verification: production web build and TypeScript passed; 139 web unit tests passed. Chromium, Firefox and WebKit passed six settings/navigation scenarios plus three authentication setups after the immediate-dismissal race was fixed. The three dashboard/chart scenarios passed in the preceding cross-browser run. An additional Chromium 320px Arabic RTL warning check passed with no axe WCAG A/AA violations or page errors. No live purchases, real account updates, browser-provider AI requests or production deployment were exercised.

- Release-review corrections: appointment and sync timestamps now use browser-local time with an explicit timezone; goal dates, range and chart labels also use the browser timezone. Stable UTC server rendering avoids hydration discrepancies. The last 7 days are calendar days in that timezone, so the totals match the chart.
- Settings intercepts same-tab links before navigation whenever a tracked draft or save is pending. Keep editing cancels navigation; Discard proceeds only when no save is pending. A native beforeunload warning covers refresh/full-document exits. Same-document browser history navigation and live OAuth/payment portal returns were not exercised.
- Verification: 139 web unit tests, changed-file lint/format, TypeScript and production build passed. All 21 Playwright tests (18 browser scenarios and 3 synthetic authentication setups) passed without retries across Chromium, Firefox and WebKit, including price-link draft protection and Los Angeles/Riyadh appointment and sync times. Arabic mobile and desktop screenshots inspected. No production database, live payment, or real dating-platform actions.
