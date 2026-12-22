# YOVLO metrics

How the PRD's north star and guardrails are measured during the tester beta.

## Privacy

- Off until the tester turns on usage stats (`telemetryConsent`). The analytics package sends nothing without it, and turning it on starts the count from that moment (earlier activity is never sent).
- Events carry counts, yes/no and fixed labels only. `safeData` in `src/modules/yovlo/lib/telemetry.ts` drops any other text, and `telemetry.test.ts` checks that no name, chat or place gets through.
- One tester = one PostHog `person_id` (an anonymous install id unless they sign in).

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
