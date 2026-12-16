# Decisions

One entry per decision that would be expensive to reverse. Newest first.

## 2026-12-16 - YOVLO Plus pricing (Proposed, not decided)

- **Status:** Proposed for #185. The owner decides; nothing in code, checkout or the deck changes until then.
- **Decision (recommended):** YOVLO Plus at **$9.99/month or $59.99/year** (yearly = 6 months' price, ~$5/month, "save 50%"). Keep the 7-day trial on monthly and 14-day on yearly (`PREMIUM_TRIAL_DAYS`), plus a no-card Cloud taste (below).
- **Why:** `marketing/COMPETITORS.md` (checked 2026-12-16): web monthly plans cluster at $5 to $13 (TextGlow $4.99, Auto Swiper $6/$9, Swiperino $9.99, YourMove $12.99); yearly at $36 to $80 (Auto Swiper Pro $59, YourMove $44.99, RIZZ $69.99, WingAI $79.99). Today's $19/$89 sits at the top of both, where only app-store weekly-plan anchors and Auto Swiper's top tier live. Plus is a convenience (no key, no setup) because Free is the full product with the user's own AI, so it should not price above tools that sell features. $9.99 matches the closest extension (Swiperino) and Auto Swiper Pro, which also auto-swipe and message; the yearly at $59.99 equals Auto Swiper Pro yearly and undercuts RIZZ and WingAI.
- **Free vs Plus per feature:**

  | Feature                                                 | Free (own AI)                        | Plus                                                                                                |
  | ------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------- |
  | Chats, drafts, Copilot, Today, Matches, Dates, Insights | Yes                                  | Yes                                                                                                 |
  | Autopilot (10 s cancel, Pause, ask-out waits for OK)    | Yes                                  | Yes                                                                                                 |
  | Auto-swipe, daily cap 25/50/100                         | Yes, same caps                       | Yes, same caps                                                                                      |
  | AI                                                      | Built-in, Ollama, LM Studio, own key | **YOVLO Cloud AI**, no key; fair use 1,500 drafts/month (set from real provider cost before launch) |
  | Sync, account, dashboard                                | Yes (opt-in)                         | Yes (opt-in)                                                                                        |

  Autopilot and auto-swipe stay free: caps and the `actions` gate are safety limits, not upsell levers, and charging for automation would make Plus look like paying for Tinder risk. The only paid value stays hosted AI, as `STORE.md` already says.

- **Free Cloud trial:** every signed-in account gets **20 Cloud drafts once, no card**, so people without a key see Cloud quality before checkout (Sparks gives 5, competitors mostly need a card). After that, the paywall offers the 7-day (monthly) or 14-day (yearly) card trial. Cloud stays off by default and per account (PRD).
- **Regional/PPP pricing:** **Yes, one lower tier at launch.** en/es/ar target Spanish- and Arabic-speaking markets where $9.99 is a large share of income (e.g. Mexico, Colombia, Egypt, Morocco). Offer **$4.99/month, $29.99/year** in a short country list set by the owner; Gulf states, US, EU and UK pay the full price. Use the billing provider's per-country prices if it has them; if not, start without PPP and add it before marketing in those countries rather than use public coupon codes (they leak).
- **Alternative:** **$12.99/month, $79.99/year**, single global price, no PPP. Matches YourMove monthly and WingAI yearly, earns more per user and keeps billing simple; costs conversion in es/ar markets and sits above the extension competitors.
- **Alternatives rejected:** keep $19/$89 (top of both clusters for a convenience add-on); weekly plans (impulse pricing, off-brand for "plain, warm, honest"); lifetime one-time like Botly (hosted AI has an ongoing cost).
- **Follow-ups once decided (not done here):** prices in `packages/billing/shared/src/config/index.ts` and the provider price ids (`PREMIUM_PRICE_IDS`, mobile store products), the Cloud draft cap and free-draft counter on the server (`/api/sway`), `marketing/deck/OUTLINE.md` "Prices: TBD", `marketing/CHANNELS.md` CAC ceiling, `apps/extension/STORE.md`, pricing copy in `packages/i18n`.
- **Revisit when:** 100 paying users or 30 days after launch (trial-to-paid and Cloud cost per user known), or a competitor in the table changes price by 30% or more.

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
