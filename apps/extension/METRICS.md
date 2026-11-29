# YOVLO metrics

How the PRD's north star and guardrails are measured during the tester beta.

## Privacy

- Off until the tester turns on usage stats (`telemetryConsent`). The analytics package sends nothing without it.
- Events carry counts, yes/no and fixed labels only. `safeData` in `src/modules/sway/lib/telemetry.ts` drops any other text, and `telemetry.test.ts` checks that no name, chat or place gets through.
- One tester = one PostHog `person_id` (an anonymous install id unless they sign in).

## Events

| Event                       | When                                   | Properties                                |
| --------------------------- | -------------------------------------- | ----------------------------------------- |
| `sway_date_confirmed`       | The tester taps Confirm date           | none                                      |
| `sway_draft_sent`           | A panel Send                           | `as`: `asis`, `edited` or `own`           |
| `sway_not_like_me`          | "Not like me" on a draft               | none                                      |
| `sway_paused`               | Pause or Resume                        | `paused`, `from`: header, settings, today |
| `sway_autopilot_off`        | The tester leaves Autopilot            | none                                      |
| `sway_restriction_reported` | Settings → Report a Tinder restriction | none                                      |
| `sway_activity`             | Counts since the last flush            | `kind`, `via`, `count`                    |
| `sway_mode_changed`         | A mode preset is picked                | `mode`                                    |
| `sway_onboarded`            | First run finished                     | none                                      |

## Weekly per-tester query (PostHog SQL)

```sql
SELECT
  person_id,
  toStartOfWeek(timestamp) AS week,
  countIf(event = 'sway_date_confirmed') AS confirmed_dates,
  countIf(event = 'sway_draft_sent') AS sends,
  countIf(event = 'sway_draft_sent' AND properties.as = 'asis') AS sent_as_is,
  countIf(event = 'sway_not_like_me') AS not_like_me,
  countIf(event = 'sway_paused' AND properties.paused = true) AS pauses,
  countIf(event = 'sway_autopilot_off') AS autopilot_off,
  countIf(event = 'sway_restriction_reported') AS restrictions
FROM events
WHERE event LIKE 'sway_%'
  AND timestamp >= now() - INTERVAL 8 WEEK
GROUP BY person_id, week
ORDER BY week DESC, confirmed_dates DESC
```

- **North star:** `confirmed_dates` per active tester per week. A tester is active in a week if they sent any `sway_*` event that week.
- **Drafts sent as-is:** `sent_as_is / sends`.
- **"Not like me" rate:** `not_like_me / sends`.
- **Pause and Autopilot-off rate:** `pauses` and `autopilot_off` per active tester.
- **Tinder restriction reports:** `restrictions` (any non-zero week gets a follow-up with that tester).
