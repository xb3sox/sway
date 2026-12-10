# YOVLO metrics

How the PRD's north star and guardrails are measured during the tester beta.

## Privacy

- Off until the tester turns on usage stats (`telemetryConsent`). The analytics package sends nothing without it, and turning it on starts the count from that moment (earlier activity is never sent).
- Events carry counts, yes/no and fixed labels only. `safeData` in `src/modules/sway/lib/telemetry.ts` drops any other text, and `telemetry.test.ts` checks that no name, chat or place gets through.
- One tester = one PostHog `person_id` (an anonymous install id unless they sign in).

## Events

| Event                       | When                                   | Properties                                |
| --------------------------- | -------------------------------------- | ----------------------------------------- |
| `sway_date_confirmed`       | A date turns confirmed (once per date) | none                                      |
| `sway_draft_sent`           | A panel Send, once Tinder shows it     | `as`: `asis`, `edited`, `own`; `at` (ms)  |
| `sway_not_like_me`          | "Not like me" on a draft               | none                                      |
| `sway_paused`               | Pause or Resume                        | `paused`, `from`: header, settings, today |
| `sway_autopilot_off`        | Autopilot left (preset or one action)  | none                                      |
| `sway_restriction_reported` | Settings → Report a Tinder restriction | none (sent only with usage stats on)      |
| `sway_selector_broken`      | DOM canary paused auto (panel open)    | `which`: main, composer, thread; `at`     |
| `sway_activity`             | Counts since the last flush            | `kind`, `via`, `count`                    |
| `sway_mode_changed`         | A mode preset is picked                | `mode`                                    |
| `sway_onboarded`            | First run finished                     | none                                      |

## Weekly per-tester query (PostHog SQL)

```sql
-- Draft sends can reach PostHog later than they happened (panel closed):
-- their own `at` decides the week.
SELECT
  person_id,
  toStartOfWeek(
    if(properties.at IS NOT NULL, fromUnixTimestamp64Milli(toInt64(properties.at)), timestamp)
  ) AS week,
  countIf(event = 'sway_date_confirmed') AS confirmed_dates,
  -- One per send (its `at`), even if two panel windows flushed it.
  uniqExactIf(properties.at, event = 'sway_draft_sent' AND properties.as IN ('asis', 'edited')) AS drafts_sent,
  uniqExactIf(properties.at, event = 'sway_draft_sent' AND properties.as = 'asis') AS sent_as_is,
  countIf(event = 'sway_not_like_me') AS not_like_me,
  countIf(event = 'sway_paused' AND properties.paused = true) AS pauses,
  countIf(event = 'sway_autopilot_off') AS autopilot_off,
  countIf(event = 'sway_restriction_reported') AS restrictions,
  uniqIf(properties.at, event = 'sway_selector_broken') AS selector_breaks
FROM events
WHERE event LIKE 'sway_%'
  AND event != 'sway_activity'
  AND timestamp >= now() - INTERVAL 8 WEEK
GROUP BY person_id, week
ORDER BY week DESC, confirmed_dates DESC
```

- **North star:** `confirmed_dates` per active tester per week. A tester is active in a week if they have any `sway_*` event other than `sway_activity` that week (`sway_activity` batches counts when the panel opens, so it can land in a later week).
- **Drafts sent as-is:** `sent_as_is / drafts_sent` (the tester's own messages, `as = 'own'`, are left out).
- **"Not like me" rate:** `not_like_me / drafts_sent`.
- **Pause and Autopilot-off rate:** `pauses` and `autopilot_off` per active tester.
- **Tinder restriction reports:** `restrictions` (any non-zero week gets a follow-up with that tester).
