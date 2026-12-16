# Decisions

One entry per decision that would be expensive to reverse. Newest first.

## 2026-12-16 - Payments and tax: Stripe + Stripe Tax vs a merchant of record (Proposed)

- **Status:** Proposed. The owner decides; nothing is implemented. Refs #184.
- **Context:** YOVLO Plus (hosted AI drafts, monthly/yearly, 7-day trial) sells worldwide (en/es/ar: EU, UK, US, MENA, LatAm) from a US LLC formed with Stripe Atlas that already has a Stripe account. The web app's active billing provider is Stripe (`packages/billing/web/src/providers/index.ts`); Lemon Squeezy, Polar and Dodo providers exist in code, Paddle does not. The product automates and assists Tinder and warns users it may break Tinder's terms, so the providers' acceptable-use rules matter as much as fees.
- **Sources:** all pages below were read on 2026-12-16. Anything marked _unverified_ was not on those pages.

| | Stripe + Stripe Tax | Lemon Squeezy | Paddle | Polar |
| --- | --- | --- | --- | --- |
| Seller of record | The LLC | Lemon Squeezy | Paddle | Polar |
| Card fee | 2.9% + $0.30 domestic; +1.5% international card; +1% if currency conversion [1] | 5% + 50¢ [2] | 5% + 50¢ [3] | Starter 5% + 50¢ (free); Pro 3.8% + 40¢ ($20/mo); Growth 3.6% + 35¢ ($100/mo); Scale 3.4% + 30¢ ($400/mo) [4] |
| Extra fees | Billing 0.7% of subscription volume [5]; Tax Basic 0.5% per transaction (no-code) or 50¢ (API) where registered, or Tax Complete from $90/mo on a 1-year contract [6] | +1.5% outside US; +1.5% PayPal; +0.5% subscriptions [7] | None listed on the pricing page; international or subscription surcharges _unverified_ [3] | +1.5% cards issued outside the US; fees on the tax-inclusive total [4] |
| Illustrative $10/mo, EU card, pre-tax | ≈ $0.86 (+$0.10 with conversion), plus Tax Complete if chosen; whether Checkout counts as Tax "no-code" is _unverified_ | ≈ $1.20 | ≈ $1.00 | Starter ≈ $1.15; Pro ≈ $0.93 + $20/mo |
| Tax handling | Calculates and collects in 100+ countries; monitors thresholds; Stripe registers and files itself in the US, Canada (federal simplified) and EU non-Union OSS, partners elsewhere (Tax Complete) [6] | Collects, files and remits as MoR "across all jurisdictions" [2] | Tax and compliance included as MoR [3]; per-country list _unverified_ | Collects and remits sales tax/VAT as MoR [8]; per-country list _unverified_ |
| Burden on the LLC | High: the LLC registers and files. EU non-Union OSS and UK VAT likely from the first B2C sale (no threshold for non-established digital sellers: general rule, _unverified_ here, confirm with an accountant); US states once Stripe flags nexus; MENA/LatAm digital-services VAT country by country (_unverified_). Tax Complete covers 2 registrations and 4 filings a year; extras cost more (amount _unverified_) [6] | Low: MoR files; the LLC reports payouts as income | Low (MoR) | Low (MoR) |
| Payout to a US LLC | Standard payouts free; Instant Payouts 1.5% [1] | Bank via Stripe free in the US; PayPal $0.50; twice a month [7][2] | Pays out worldwide except sanctioned countries [9]; fees _unverified_ | Stripe payout fees passed on at cost [4]; amounts _unverified_ |
| Acceptable use for a Tinder automation tool | **Restricted, not prohibited:** "Online dating and matchmaking services" need extra due diligence [10]. Also prohibited: products that "facilitate infringement upon the trademark, patent, copyright, trade secrets, proprietary, or privacy rights of any third party" [10]. Risk: **medium** (review, possible hold) | **Prohibited:** "Dating sites" and "Any products restricted by our payment processing partners" (links Stripe's list) [11]. Risk: **high** | **Prohibited:** "Adult and other age-restricted content and services, including … dating services/applications" and products that infringe "terms and conditions … of another party" [12]. Risk: **high** | **Prohibited:** "Services to circumvent the rules, paywalls or terms of other services"; "AI Content Generation tools (text …)" need closer review [13]. Risk: **high** |
| Code swap from today | None: provider wired; #166 (products/prices, keys, webhook) assumes Stripe | Provider exists; new products, webhooks, price ids, tests; Stripe-only `refund.ts` has no equivalent | No provider in code: build one | Provider exists; same rework as Lemon Squeezy |

- **Recommendation:** Stripe + Stripe Tax, with the LLC as seller of record.
  1. It is the only option whose published rules don't prohibit the product outright. Lemon Squeezy and Paddle name dating products, and Polar names tools that get around other services' terms. Stripe puts dating in a due-diligence category. Account review is still a real risk: describe the product plainly (an AI assistant and automation extension for dating apps) when Stripe asks, rather than finding out at the first payout.
  2. It costs the least per transaction (≈ 8.6% vs 9 to 12% on a $10 EU sale) and needs no code swap, so #166 stays as written.
  3. The cost is compliance work, which the LLC carries. Budget for Tax Complete, or an accountant, from launch, because EU and UK VAT on digital services very likely applies from the first sale.
- **Alternatives rejected:** Lemon Squeezy, Paddle and Polar. Each is cheaper to run on tax, but its policy prohibits the product, so the account could be closed and payouts held. Stripe Managed Payments (Stripe's own MoR, 3.5% per transaction [1], works with Checkout and supports AI-as-a-service tax codes and US sellers [14]) is the closest fallback. It was not in this comparison, and whether its 3.5% is added to the standard card fee, and how it treats the dating restriction, are _unverified_.
- **Follow-up if accepted (separate agent PR with the `human` label, not done here):** in `packages/billing/web/src/providers/stripe/checkout.ts`, set `automatic_tax: { enabled: true }` and `tax_id_collection: { enabled: true }` on the session. Collect the billing address, and for existing customers set `customer_update` (address and name) as Stripe requires. Decide whether prices are tax-exclusive or tax-inclusive (`tax_behavior`). Set a product tax code under #166 (an AIaaS or SaaS personal-use code). Test-mode EU checkout must show VAT. Legal pages name the LLC as seller of record.
- **Revisit when:** Stripe declines or restricts the account (then evaluate Managed Payments first, the MoRs only after asking them in writing about the product); the registration and filing cost outgrows a merchant of record's extra fee; or the product drops Tinder automation.
- **Sources:**
  [1] https://stripe.com/payments/pricing ·
  [2] https://www.lemonsqueezy.com/pricing ·
  [3] https://www.paddle.com/pricing ·
  [4] https://polar.sh/docs/merchant-of-record/fees ·
  [5] https://stripe.com/pricing ·
  [6] https://stripe.com/tax/pricing ·
  [7] https://docs.lemonsqueezy.com/help/getting-started/fees ·
  [8] https://polar.sh/docs/merchant-of-record/introduction ·
  [9] https://www.paddle.com/help/start/intro-to-paddle/which-countries-are-supported-by-paddle ·
  [10] https://stripe.com/legal/restricted-businesses ·
  [11] https://docs.lemonsqueezy.com/help/getting-started/prohibited-products ·
  [12] https://www.paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle ·
  [13] https://polar.sh/legal/acceptable-use-policy (redirected from https://polar.sh/docs/merchant-of-record/acceptable-use) ·
  [14] https://docs.stripe.com/payments/managed-payments/eligibility

## 2026-11-30 - Web app runs its own unit tests

- **Decision:** `apps/web` adds `vitest` (workspace catalog version) as a dev dependency and a `test` script, using the shared `@workspace/vitest-config`.
- **Why:** #73 needs regression tests for robots.txt, the sitemap and the public nav links; web had no unit test runner.
- **Alternatives rejected:** Playwright e2e only (slow, needs a running server).
- **Revisit when:** web tests need a DOM (add jsdom and React Testing Library then).

## 2026-11-29 - Chrome and Edge only

- **Decision:** YOVLO ships for Chrome and Edge. The Firefox build, its `gecko` manifest block (with its data-collection declaration) and the Firefox publish step are removed; Edge publishes its own `build:edge` zip.
- **Why:** the launch targets Chrome and Edge (PRD), and a Firefox manifest declaring data collection the store listing doesn't disclose is a mismatch reviewers flag.
- **Alternatives rejected:** keeping Firefox "for later" (an untested build and disclosures to keep in sync).
- **Revisit when:** a Firefox listing is planned; MV3 side-panel support there is the first thing to check.

## 2026-11-29 - axe in the extension e2e, and an AA-safe orange

- **Decision:** `@axe-core/playwright` (dev dependency of `apps/extension`) checks every panel screen and first run for WCAG 2.2 AA in English and Arabic. To reach 0 violations, the light orange theme's `primary` moves from `#f14704` to a burnt orange (`oklch(0.505 0.18 44)`, about `#b23100`), `muted-foreground` and `success` get slightly darker. Primary pills use a lighter tint (10%), which still passes when stacked on a tinted card, and the primary button and badge hover at 90% in light mode (80% failed; dark mode keeps 80% so other palettes are unchanged). In dark mode, text on the orange is dark instead of near-white (3.5:1 before) and the dark orange is brighter (oklch L 0.72) so its 80% hover passes too. The panel specs scan light and dark.
- **Why:** CONSTRAINTS.md requires 0 axe violations. The old primary failed 4.5:1 for white text on it (3.5), for orange text on white (3.7) and on its own tints (2.8 to 3.3).
- **Alternatives rejected:** a second "text" token beside a bright fill color (more churn across components, and white text on the bright fill still fails); lowering the bar.
- **Revisit when:** the brand palette is redesigned (#72), or dark mode gets its own axe pass.

## YYYY-MM-DD - Title

- **Decision:**
- **Why:**
- **Alternatives rejected:**
- **Revisit when:**
