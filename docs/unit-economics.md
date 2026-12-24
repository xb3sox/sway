# Unit economics: YOVLO Cloud drafts

Prices checked 2026-12-22: plans from `DECISIONS.md` (2026-12-16), model price from
[OpenAI](https://developers.openai.com/api/docs/models/gpt-6-luna).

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
A draft that fails on our side is given back. To bound what failures can ask of
the model, a user gets 10 per 10 minutes, then `503` without a call (`FAILED_DRAFTS`);
requests sent at once can overshoot that up to the 60 / 10 min cap.

## Free drafts

Every verified account gets 20 once (`FREE_DRAFTS`), at $0.10 / $0.50 per 1M tokens. The bound
is an estimate at one token per character; rare symbols can take more:

| Per account                               | Typical | Hostile (bound) |
| ----------------------------------------- | ------- | --------------- |
| 20 answers, once                          | $0.007  | $0.07           |
| Tries without an answer, up to 30 per day | $0.011  | ~$0.11 / day    |

Every call that may have been billed is such a try: over 30 seconds, the panel
left, a broken connection, nothing to show. Drafts being written count towards
the 30, and the SDK never asks again for a free draft. A call the provider
refused, or that never reached it, is normally not billed and not a try
(`isNotBilled`).

The AI provider's own monthly budget is the last stop for all accounts together.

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

| Plan                                | Price       | Net / month               | 30% of net (cap budget) |
| ----------------------------------- | ----------- | ------------------------- | ----------------------- |
| Premium monthly                     | $9.99       | $9.40                     | $2.82                   |
| Premium yearly                      | $59.99 / yr | $4.83                     | $1.45                   |
| Regional monthly                    | $4.99       | $4.55                     | $1.36                   |
| Regional yearly                     | $29.99 / yr | $2.40                     | $0.72                   |
| Premium lifetime (mobile, one-time) | $199        | n/a: no recurring revenue | see below               |

Margin per plan = net / month − cost(user). The budget in `CONSTRAINTS.md` is
the full-price **yearly** plan: ≤ $1.45/month. Regional yearly is tighter still: $0.72.
Fees not counted here: Stripe Billing, Stripe Tax, international cards and currency conversion.

### Cap check

`gpt-6-luna` costs $0.10 / $0.50 per 1M input / output tokens. At the 1,000-draft cap:

| Drafts          | Cost / month | Yearly budget ($1.45) | Regional yearly ($0.72) | Cap that fits yearly / regional |
| --------------- | ------------ | --------------------- | ----------------------- | ------------------------------- |
| Typical (est.)  | $0.35        | Fits                  | Fits                    | 4,142 / 2,057                   |
| Full, Arabic    | $1.88        | **Over**              | **Over**                | 772 / 383                       |
| Hostile (bound) | $3.49        | **Over**              | **Over**                | 415 / 206                       |

Typical use fits every plan. A user who fills every draft to the limit goes over the 30%
budget, and a stolen session on regional yearly costs more than the plan earns ($2.40).

**Open (owner):** keep 1,000 and accept that worst case, lower the cap, or tighten the input
limit. Recheck with real usage before the store launch. The lifetime plan has no monthly
revenue: either drop Cloud from lifetime or budget it from the $199.
