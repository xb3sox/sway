# Metrics

What YOVLO measures, which event feeds each number, and the targets that decide whether to keep going. Refs #198.

- Event reference, privacy rules and the PostHog SQL queries: [`apps/extension/METRICS.md`](apps/extension/METRICS.md).
- Extension event names: `YovloEvent` in `apps/extension/src/modules/yovlo/lib/telemetry.ts`. Web funnel events: `FunnelEvent` in `apps/web/src/modules/marketing/analytics/funnel.ts`.
- Everything here is opt-in: extension events need usage stats on, web events need the cookie banner's measurement consent. Counts, yes/no and fixed labels only.

## North star

**Confirmed dates per active tester per week** (PRD). A tester is active in a week when they send any `yovlo_*` event other than `yovlo_activity` that week.

## Dashboard: metric → event

| Metric                        | Formula                                                                    | Event(s) in code                                                                                                                         | Status                                        |
| ----------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Confirmed dates / active / wk | `count(yovlo_date_confirmed) / active testers`                             | `yovlo_date_confirmed`                                                                                                                   | Emitted                                       |
| As-is rate                    | `yovlo_draft_sent{as=asis} / yovlo_draft_sent{as in (asis, edited)}`       | `yovlo_draft_sent` (`as`, `at`)                                                                                                          | Emitted                                       |
| "Not like me" rate            | `yovlo_not_like_me / drafts sent`                                          | `yovlo_not_like_me`                                                                                                                      | Emitted                                       |
| Pause rate                    | `yovlo_paused{paused=true}` per active tester                              | `yovlo_paused` (`paused`, `from`)                                                                                                        | Emitted                                       |
| Autopilot-off rate            | `yovlo_autopilot_off` per active tester                                    | `yovlo_autopilot_off`                                                                                                                    | Emitted                                       |
| Tinder restrictions           | `count(yovlo_restriction_reported)`                                        | `yovlo_restriction_reported`                                                                                                             | Emitted; alert below                          |
| Selector breaks (DOM canary)  | distinct `at` of `yovlo_selector_broken`                                   | `yovlo_selector_broken` (`which`, `at`)                                                                                                  | Emitted                                       |
| Onboarding funnel             | distinct people per step, step ÷ previous step                             | `landing_view` → `install_click` → `yovlo_onboarding_step` (welcome, disclosure, connect, mode) → `yovlo_onboarded` → first draft → date | Emitted; see gaps 1 and 2                     |
| Installs                      | weekly installs                                                            | none                                                                                                                                     | **Gap 3**: Chrome Web Store / Edge dashboards |
| Activation %                  | installs that reach a first `yovlo_draft_sent` (asis/edited) within 7 days | `yovlo_draft_sent`, but no install event to divide by                                                                                    | **Gap 3**                                     |
| Trial starts, trial → paid %  | paid subscriptions ÷ trials started, by cohort                             | none                                                                                                                                     | **Gap 4**: Stripe Billing only                |
| MRR, churn                    | Stripe MRR; cancelled ÷ active subscriptions per month                     | none                                                                                                                                     | **Gap 4**: Stripe Billing only                |
| Uninstalls                    | weekly uninstalls                                                          | none (`/goodbye` page has a feedback form, no event)                                                                                     | **Gap 5**: store dashboards only              |
| Tester satisfaction           | NPS from `score`, top `reason`                                             | `yovlo_survey_answered`, `yovlo_survey_dismissed`                                                                                        | Emitted                                       |

## Gaps

1. **Onboarding funnel is blind for new installs.** `yovlo_onboarding_step` and `yovlo_onboarded` send only with usage stats on, and the usage-stats switch lives in Settings only (`UsageConsent` in `apps/extension/src/modules/yovlo/components/panel/consent.tsx`). A fresh install cannot opt in during first run, so steps 3-4 only count returning testers who re-run it. Options: an opt-in on the first-run screen, or read the funnel from store installs to `yovlo_draft_sent` instead.
2. **Docs out of step with code.** `apps/extension/METRICS.md` lists 7 first-run steps (… prefs, style, privacy, mode) and says consent is turned on at `privacy`; `ONBOARDING_STEPS` has 4 (`welcome`, `disclosure`, `connect`, `mode`) and the PRD says 5. Fix the docs to match the code.
3. **No install event.** By design (nothing is sent before consent), installs come from the Chrome Web Store and Edge Add-ons developer dashboards. Activation % is therefore a ratio of two sources: store installs (week N) ÷ distinct people with a first `yovlo_draft_sent` within 7 days. It undercounts by the share of testers without usage stats on.
4. **No billing events.** No `paywall_viewed`, `checkout_started`, `trial_started`, `subscription_started` or `subscription_cancelled` reaches analytics. Trial → paid, MRR and churn come from the Stripe Billing dashboard. If the paywall → checkout step needs measuring, add a server-side event from the Stripe webhook (no personal data) in its own issue.
5. **No uninstall event.** Uninstall counts come from the store dashboards; reasons from the `/goodbye` feedback form.

## Targets

**Proposed: owner to confirm.** Early-stage, solo founder, Chrome and Edge only, no paid ads at launch. The PRD sets north-star targets after the first tester cohort; these cover the business numbers and get revised with that baseline.

| Metric                                        | 30 days after store launch | 90 days after store launch |
| --------------------------------------------- | -------------------------- | -------------------------- |
| Installs (cumulative, Chrome + Edge)          | 300                        | 1,500                      |
| Weekly active (any non-activity `yovlo_*`)    | 60                         | 300                        |
| Activation % (first draft sent within 7 days) | 30%                        | 40%                        |
| Trial → paid % (YOVLO Plus)                   | 20%                        | 25%                        |
| Paying users                                  | 10                         | 60                         |
| MRR (at $9.99/mo, yearly counted as /12)      | $80                        | $450                       |
| Monthly paid churn                            | under 15%                  | under 10%                  |
| Confirmed dates / active tester / week        | baseline                   | baseline + 25%             |
| Tinder restriction reports                    | 0                          | 0                          |

**Kill / iterate threshold (Proposed: owner to confirm), checked at day 90:**

- **Iterate** (change onboarding, drafts or pricing; re-check in 30 days) if any of: activation under 25%, trial → paid under 10%, monthly churn over 15%, or the north star flat against the beta baseline.
- **Kill or pivot** if, after one iterate cycle, MRR is under $200 **and** weekly active is under 150; or at once if restriction reports keep coming after a fix (more than 2 in any 30 days), since that means the product puts users' Tinder accounts at risk.

## Alert: `yovlo_restriction_reported > 0`

Any Tinder restriction report is urgent: it can mean Tinder changed its detection, and the response is the `yovlo-automation` kill switch (PRD). Set up in PostHog (project for the extension):

1. **Insight:** Product analytics → New insight → Trends. Series: event `yovlo_restriction_reported`, Total count. Interval: Day. Date range: last 7 days. Save as "Tinder restriction reports".
2. **Alert:** on the saved insight, Alerts → New alert. Name "Tinder restriction reported". Condition: series value **is above 0** (absolute value), checked **hourly**, for the current interval (today). Notify: the owner's email (and a Slack channel if connected under Settings → Integrations). Enable.
3. **Test:** with usage stats on in a dev build, Settings → Report a Tinder restriction once; the alert fires within the next hourly check. Prefer a dev build pointed at a separate PostHog project; if it goes to production, note the test so the weekly review does not count it.
4. **On alert:** check the weekly per-tester query for `restrictions`, contact the tester, and if two or more arrive within 24 hours set `YOVLO_AUTOMATION=off` and redeploy via `CI / Publish / Web`.

PostHog menu names change; if a step does not match, follow PostHog's Alerts docs for Trends insights with the same condition.
