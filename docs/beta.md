# Tester beta: weekly review

The beta ends on evidence, not gut feel. The go/no-go numbers live in #198; this page is the cadence and where to read the inputs.

## Tester survey

- **What:** two questions in the side panel's Today screen: how likely the tester is to recommend YOVLO (NPS, 0-10) and what almost made them quit (one fixed choice: setup, trust, drafts, speed, bugs, price, nothing, other).
- **When:** once, 7 days after the tester first opens the panel after onboarding. Answering or tapping "No thanks" ends it for good.
- **Privacy:** shown only with usage stats on (`telemetryConsent`). Fixed choices only, no free text, so no names, chats or places can be sent. Code: `apps/extension/src/modules/yovlo/lib/survey.ts`.
- **Events:** `yovlo_survey_answered` (`score`, `reason`) and `yovlo_survey_dismissed` (see `apps/extension/METRICS.md`).

### Reading the results (PostHog SQL)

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

## Weekly review

- **When:** every Monday, 30 minutes, owner.
- **Read, in order:**
  1. The weekly per-tester query in `apps/extension/METRICS.md` (north star and guardrails).
  2. The funnel query in `apps/extension/METRICS.md` (landing to first confirmed date).
  3. The survey query above: NPS and the top quit reason.
  4. Uninstall feedback from the goodbye page (#123).
- **Write down:** one comment on the beta epic (#50) with the week's numbers, the top quit reason, and the one thing to fix next (opened as an issue).
- **Decide:** compare against the go/no-go bar in #198. Once the bar holds, the beta ends.
