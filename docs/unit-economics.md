# Unit economics: YOVLO Cloud drafts

**Prices here are out of date.** They predate the 2026-12-16 pricing decision
($9.99/month, $59.99/year, regional $4.99/$29.99), so the $2.15 budget below and
in `CONSTRAINTS.md` is too generous. Owner: recompute both before raising a cap.

What one YOVLO Plus user (plan id `premium`) can cost us in AI calls, and whether the caps keep that
inside the price. Cloud drafts are the only per-use cost: local keys, Ollama
and Chrome's built-in model cost us nothing.

## Guards in code

| Guard            | Value                                   | Where                                      |
| ---------------- | --------------------------------------- | ------------------------------------------ |
| Input per draft  | ≤ 8,000 chars system + 24,000 prompt    | `packages/api/src/schema/yovlo.ts`         |
| Output per draft | ≤ `YOVLO_DRAFT_MAX_OUTPUT_TOKENS` (512) | `packages/api/src/modules/yovlo/router.ts` |
| Drafts per user  | 60 / 10 min, 600 / day, 1,000 / 30 days | `packages/api/src/modules/yovlo/limits.ts` |

The caps are rolling windows in Postgres (`yovlo_draft_call`), shared by every
server instance; a draft past any cap gets `429` and never reaches the model.

## Cost per draft

With `P_in` and `P_out` the model's price in USD per 1M input and output
tokens (`YOVLO_DRAFT_MODEL`, default `gpt-6-luna`):

```
cost(draft) = in_tokens × P_in / 1e6 + out_tokens × P_out / 1e6
```

| Draft           | Input tokens | Output tokens | Basis                                                      |
| --------------- | ------------ | ------------- | ---------------------------------------------------------- |
| Typical (est.)  | 2,000        | 300           | profile + last messages + style rules; three short options |
| Full, Arabic    | 16,200       | 512           | 32,300 chars at 2 chars/token, output cap                  |
| Hostile (bound) | 32,300       | 512           | 32,300 chars at ≤ 1 token/char (crafted input), output cap |

The schema caps characters, not tokens, so only the hostile row is a hard
bound per draft (rare symbols can exceed 1 token/char; a server-side token
count would make it exact).

Reasoning models count reasoning tokens as output, so the 512 cap bounds
those too; if drafts come back empty, lower reasoning effort before raising
the cap.

## Per-user cost per month

Drafts per month are estimates until we have Cloud telemetry; the cap rows
are bounds.

| User                | Drafts / month | Tokens in / out (M) | Cost                    |
| ------------------- | -------------- | ------------------- | ----------------------- |
| p50 (est.)          | 150            | 0.30 / 0.045        | 0.30 P_in + 0.045 P_out |
| p95 (est.)          | 600            | 1.20 / 0.18         | 1.20 P_in + 0.18 P_out  |
| Cap, typical drafts | 1,000          | 2.0 / 0.30          | 2.0 P_in + 0.30 P_out   |
| Cap, full Arabic    | 1,000          | 16.2 / 0.512        | 16.2 P_in + 0.512 P_out |
| Cap, hostile        | 1,000          | 32.3 / 0.512        | 32.3 P_in + 0.512 P_out |

Before this guard the bound was 600/day ≈ 18,000 drafts a month with no
output cap: 18× the current cap.

## Margin per plan (net of fees)

Stripe: 2.9% + $0.30 per charge. Store plans (mobile) pay 15–30% instead.

| Plan                                | Price    | Net / month               | 30% of net (cap budget) |
| ----------------------------------- | -------- | ------------------------- | ----------------------- |
| Premium monthly                     | $19      | $18.15                    | $5.44                   |
| Premium yearly                      | $89 / yr | $7.18                     | $2.15                   |
| Premium lifetime (mobile, one-time) | $199     | n/a: no recurring revenue | see below               |

Margin per plan = net / month − cost(user). The binding plan is **yearly**:
cap-level cost must stay ≤ $2.15/month.

### Cap check

The cap holds the 30% rule when:

- real users (full Arabic drafts) at the cap: `16.2 P_in + 0.512 P_out ≤ 2.15`
- a stolen session (hostile drafts) at the cap: `32.3 P_in + 0.512 P_out ≤ 2.15`

If either fails, lower the monthly cap to `floor(2.15 / cost(draft))` for
that row, or tighten the input caps.

| `P_in` / `P_out` (USD per 1M) | Typical cap | Arabic cap | Hostile cap | Monthly cap that fits       |
| ----------------------------- | ----------- | ---------- | ----------- | --------------------------- |
| $0.10 / $0.40                 | $0.32       | $1.82      | $3.43       | 625 (hostile)               |
| $0.40 / $1.60                 | $1.28       | $7.30      | $13.74      | 294 (Arabic), 156 (hostile) |

**Open (owner):** fill in the contracted price for `YOVLO_DRAFT_MODEL` here and
rerun the check; this doc carries no provider price on purpose (none is
verified in the repo). The lifetime plan has no monthly revenue: every
lifetime Cloud user costs up to the cap forever, so either drop Cloud from
lifetime or budget it from the $199 (at worst-case cap cost, months until
loss = net / cost).
