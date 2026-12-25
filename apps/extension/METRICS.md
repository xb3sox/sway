# YOVLO metrics

What YOVLO measures, which event feeds each number, how to read it, and the targets that decide whether to keep going. Event names in code: `YovloEvent` (`src/modules/yovlo/lib/telemetry.ts`) and, on the web, `FunnelEvent` (`apps/web/src/modules/marketing/analytics/funnel.ts`).

## Privacy

- Off until the tester turns on usage stats (`telemetryConsent`). The analytics package sends nothing without it, and turning it on starts the count from that moment (earlier activity is never sent).
- Events carry counts, yes/no and fixed labels only. `safeData` in `src/modules/yovlo/lib/telemetry.ts` drops any other text, and `telemetry.test.ts` checks that no name, chat or place gets through.
- One tester = one PostHog `person_id` (a random install id, linked to their account id once they sign in).

## Events

| Event                        | When                                   | Properties                                |
| ---------------------------- | -------------------------------------- | ----------------------------------------- |
| `yovlo_date_confirmed`       | A date turns confirmed (once per date) | none                                      |
| `yovlo_draft_sent`           | A panel Send, once Tinder shows it     | `as`: `asis`, `edited`, `own`; `at` (ms)  |
| `yovlo_not_like_me`          | "Not like me" on a draft               | none                                      |
| `yovlo_paused`               | Pause or Resume                        | `paused`, `from`: header, settings, today |
| `yovlo_autopilot_off`        | Autopilot left (preset or one action)  | none                                      |
| `yovlo_restriction_reported` | Settings → Report a Tinder restriction | none (sent only with usage stats on)      |
| `yovlo_selector_broken`      | DOM canary paused auto (panel open)    | `which`: main, composer, thread; `at`     |
| `yovlo_activity`             | Counts since the last flush            | `kind`, `via`, `count`                    |
| `yovlo_mode_changed`         | A mode preset is picked                | `mode`                                    |
| `yovlo_onboarded`            | First run finished                     | none                                      |
| `yovlo_onboarding_step`      | A first-run step shown                 | `step`: welcome … mode (see Funnel)       |
| `yovlo_survey_answered`      | Tester survey sent (once, day 7+)      | `score`: 0-10; `reason`: a fixed label    |
| `yovlo_survey_dismissed`     | Tester survey closed without an answer | none                                      |

## Weekly per-tester query (PostHog SQL)

```sql
-- Draft sends can reach PostHog later than they happened (panel closed):
-- their own `at` decides the week.
SELECT
  person_id,
  toStartOfWeek(
    if(properties.at IS NOT NULL, fromUnixTimestamp64Milli(toInt64(properties.at)), timestamp)
  ) AS week,
  countIf(event = 'yovlo_date_confirmed') AS confirmed_dates,
  -- One per send (its `at`), even if two panel windows flushed it.
  uniqExactIf(properties.at, event = 'yovlo_draft_sent' AND properties.as IN ('asis', 'edited')) AS drafts_sent,
  uniqExactIf(properties.at, event = 'yovlo_draft_sent' AND properties.as = 'asis') AS sent_as_is,
  countIf(event = 'yovlo_not_like_me') AS not_like_me,
  countIf(event = 'yovlo_paused' AND properties.paused = true) AS pauses,
  countIf(event = 'yovlo_autopilot_off') AS autopilot_off,
  countIf(event = 'yovlo_restriction_reported') AS restrictions,
  uniqIf(properties.at, event = 'yovlo_selector_broken') AS selector_breaks
FROM events
WHERE event LIKE 'yovlo_%'
  AND event != 'yovlo_activity'
  AND timestamp >= now() - INTERVAL 8 WEEK
GROUP BY person_id, week
ORDER BY week DESC, confirmed_dates DESC
```

- **North star:** `confirmed_dates` per active tester per week. A tester is active in a week if they have any `yovlo_*` event other than `yovlo_activity` that week (`yovlo_activity` batches counts when the panel opens, so it can land in a later week).
- **Drafts sent as-is:** `sent_as_is / drafts_sent` (the tester's own messages, `as = 'own'`, are left out).
- **"Not like me" rate:** `not_like_me / drafts_sent`.
- **Pause and Autopilot-off rate:** `pauses` and `autopilot_off` per active tester.
- **Tinder restriction reports:** `restrictions` (any non-zero week gets a follow-up with that tester).

## Funnel: landing → first confirmed date

Where people drop between the landing page and a first date. Each step counts distinct people that week; web and extension are different people ids (no id crosses the store), so the funnel compares step totals, not one person's path.

| #   | Step                 | Event                                           | Sent from                                           |
| --- | -------------------- | ----------------------------------------------- | --------------------------------------------------- |
| 1   | Landing page viewed  | `landing_view` (`locale`, `utm_*`)              | Web home page, after cookie consent (`measurement`) |
| 2   | Store button clicked | `install_click` (`store`, `locale`, `utm_*`)    | Web hero and footer, after cookie consent           |
| 3   | First-run step shown | `yovlo_onboarding_step` (`step`, in this order) | Panel: welcome, disclosure, connect, mode           |
| 4   | First run finished   | `yovlo_onboarded`                               | Panel                                               |
| 5   | First draft sent     | first `yovlo_draft_sent` (`as` asis or edited)  | Panel                                               |
| 6   | First date confirmed | first `yovlo_date_confirmed`                    | Panel                                               |

- **Consent:** web events need the cookie banner's measurement consent (`src/modules/marketing/analytics/funnel.ts` in `apps/web`); `utm_*` is kept only as a short lowercase slug, and nothing a visitor typed is sent. Extension events need usage stats on, so step 3 counts only testers with usage stats on while the step is shown; a fresh install can only turn it on at `mode`, the last step (an optional switch, off by default), so the extension funnel is read from `mode` on; earlier steps count returning testers only.
- **Web provider:** steps 1-2 go to the web app's analytics provider. With PostHog on the web (`packages/analytics/web/src/providers/index.tsx`) the query below covers the whole funnel; with Vercel Analytics, read steps 1-2 in its Events view and run the query for steps 3-6.

```sql
-- Distinct people reaching each step, by the week they first reached it.
WITH firsts AS (
  SELECT
    person_id,
    multiIf(
      event = 'landing_view', '1 landing_view',
      event = 'install_click', '2 install_click',
      event = 'yovlo_onboarding_step', concat('3 step ', toString(properties.step)),
      event = 'yovlo_onboarded', '4 yovlo_onboarded',
      event = 'yovlo_draft_sent', '5 first_draft',
      '6 date_confirmed'
    ) AS step,
    min(timestamp) AS reached
  FROM events
  WHERE (
      event IN ('landing_view', 'install_click', 'yovlo_onboarding_step', 'yovlo_onboarded', 'yovlo_date_confirmed')
      OR (event = 'yovlo_draft_sent' AND properties.as IN ('asis', 'edited'))
    )
    AND timestamp >= now() - INTERVAL 8 WEEK
  GROUP BY person_id, step
)
SELECT toStartOfWeek(reached) AS week, step, count() AS people
FROM firsts
GROUP BY week, step
ORDER BY week DESC, step
```

- **Drop-off:** `people` of a step divided by the step before it in the same week (step 3 rows in first-run order).

## Waitlist and sign-up counts

Counted from our own database, not from analytics: nothing extra is sent or stored, and people who decline cookies count too. Run it in Supabase, SQL editor. It returns totals only, no address.

```sql
SELECT
  week::date AS week,
  count(*) FILTER (WHERE kind = 'waitlist') AS waitlist,
  count(*) FILTER (WHERE kind = 'account') AS accounts,
  count(*) FILTER (WHERE kind = 'account' AND confirmed) AS confirmed_accounts
FROM (
  SELECT date_trunc('week', created_at) AS week, 'waitlist' AS kind, false AS confirmed
  FROM waitlist
  UNION ALL
  SELECT date_trunc('week', created_at), 'account', email_verified
  FROM "user"
  WHERE is_anonymous IS NOT TRUE
) AS joined
GROUP BY week
ORDER BY week DESC
```

- **Undercounts:** a person who leaves the waitlist or deletes the account is gone from the table, and waitlist entries are deleted after 12 months. Write the week's numbers down in the weekly review.

## Business metrics

These need a source outside PostHog, or combine two:

| Metric                       | Formula                                                                      | Source                                      |
| ---------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------- |
| Installs, uninstalls         | per week                                                                     | Chrome Web Store and Edge dashboards        |
| Activation %                 | store installs that reach a first `yovlo_draft_sent` (asis/edited) in 7 days | Store installs ÷ distinct people in PostHog |
| Trial starts, trial → paid % | paid subscriptions ÷ trials started, by cohort                               | Stripe Billing                              |
| MRR, churn                   | Stripe MRR; cancelled ÷ active subscriptions per month                       | Stripe Billing                              |

- **No install event, by design:** nothing is sent before consent. Activation therefore undercounts by the share of testers without usage stats on.
- **No billing events:** if the paywall → checkout step needs measuring, add a server-side event from the Stripe webhook (no personal data) in its own issue.
- **No uninstall event:** reasons come from the `/goodbye` feedback form.

## Tester survey

- **What:** two questions in the side panel's Today screen: how likely the tester is to recommend YOVLO (NPS, 0-10) and what almost made them quit (one fixed choice: setup, trust, drafts, speed, bugs, price, nothing, other).
- **When:** once, 7 days after the tester first opens the panel after onboarding. Answering or tapping "No thanks" ends it for good.
- **Privacy:** shown only with usage stats on (`telemetryConsent`). Fixed choices only, no free text, so no names, chats or places can be sent. Code: `apps/extension/src/modules/yovlo/lib/survey.ts`.
- **Events:** `yovlo_survey_answered` (`score`, `reason`) and `yovlo_survey_dismissed`.

```sql
-- NPS and quit reasons, one answer per tester (their latest).
WITH answers AS (
  SELECT person_id,
         argMax(toInt64(properties.score), timestamp) AS score,
         argMax(properties.reason, timestamp) AS reason
  FROM events
  WHERE event = 'yovlo_survey_answered'
  GROUP BY person_id
)
SELECT
  count() AS answers,
  round(100 * (countIf(score >= 9) - countIf(score <= 6)) / count()) AS nps,
  countIf(reason = 'setup') AS setup,
  countIf(reason = 'trust') AS trust,
  countIf(reason = 'drafts') AS drafts,
  countIf(reason = 'speed') AS speed,
  countIf(reason = 'bugs') AS bugs,
  countIf(reason = 'price') AS price,
  countIf(reason = 'nothing') AS nothing,
  countIf(reason = 'other') AS other
FROM answers
```

Response rate: `yovlo_survey_answered` testers / (`yovlo_survey_answered` + `yovlo_survey_dismissed`) testers.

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

## Beta exit bar

**Confirmed by the owner on 2026-12-25.** The beta ends when all of these hold in the same weekly review:

| Check                                         | Bar                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------- |
| Testers with usage stats on, active that week | at least 15, two weeks in a row                                                       |
| First draft sent within 7 days                | at least 30% of the testers who finished the first run (the 30-day activation target) |
| Confirmed dates                               | at least 5 in total                                                                   |
| Tinder restriction reports                    | 0 in the last 14 days                                                                 |
| Messages lost, or sent without the user's OK  | 0 in the last 14 days                                                                 |
| Open P0 or P1 bugs                            | 0                                                                                     |
| Survey                                        | at least 10 answers, NPS 0 or higher                                                  |

Start with 5 testers. Invite the rest after 7 days without a Tinder warning, a lost message or an open P0 or P1.

## Alert: `yovlo_restriction_reported > 0`

Any Tinder restriction report is urgent: it can mean Tinder changed its detection, and the response is the `yovlo-automation` kill switch (PRD). Live since 2026-12-22 on the [YOVLO beta dashboard](https://eu.posthog.com/project/113767/dashboard/1238703). How it is set up:

1. **Insight:** Product analytics → New insight → Trends. Series: event `yovlo_restriction_reported`, Total count. Interval: Day. Date range: last 7 days. Save as "Tinder restriction reports".
2. **Alert:** on the saved insight, Alerts → New alert. Name "Tinder restriction reported". Condition: series value **is above 0** (absolute value), checked **hourly**, for the current interval (today). Notify: the owner's email (and a Slack channel if connected under Settings → Integrations). Enable.
3. **Test:** with usage stats on in a dev build, Settings → Report a Tinder restriction once; the alert fires within the next hourly check. Prefer a dev build pointed at a separate PostHog project; if it goes to production, note the test so the weekly review does not count it.
4. **On alert:** check the weekly per-tester query for `restrictions`, contact the tester, and if two or more arrive within 24 hours set `YOVLO_AUTOMATION=off` and redeploy via `CI / Publish / Web`.

PostHog menu names change; if a step does not match, follow PostHog's Alerts docs for Trends insights with the same condition.

## Weekly review

- **When:** every Monday, 30 minutes, owner. The beta ends on evidence, not gut feel.
- **Read, in order:** the weekly per-tester query, the funnel query, the waitlist and sign-up counts, the survey query, then uninstall feedback from the goodbye page (#123).
- **Write down:** one comment on the beta epic (#50) with the week's numbers, the top quit reason, and the one thing to fix next (opened as an issue).
- **Decide:** compare against the [beta exit bar](#beta-exit-bar). Once the bar holds, the beta ends.
