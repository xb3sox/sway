# Decisions

One entry per decision that would be expensive to reverse. Newest first.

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
