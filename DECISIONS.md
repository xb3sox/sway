# Decisions

One entry per decision that would be expensive to reverse. Newest first.

## 2026-11-29 - axe in the extension e2e, and an AA-safe orange

- **Decision:** `@axe-core/playwright` (dev dependency of `apps/extension`) checks every panel screen and first run for WCAG 2.2 AA in English and Arabic. To reach 0 violations, the light orange theme's `primary` moves from `#f14704` to a burnt orange (`oklch(0.505 0.18 44)`, about `#b23100`), `muted-foreground` and `success` get slightly darker. Primary pills are solid (a tint on a tinted card fails), and the primary button and badge hover at 90% (80% failed). In dark mode, text on the orange is dark instead of near-white (3.5:1 before) and the orange is a touch lighter (oklch L 0.65) so its hover state passes too. The panel specs scan light and dark.
- **Why:** CONSTRAINTS.md requires 0 axe violations. The old primary failed 4.5:1 for white text on it (3.5), for orange text on white (3.7) and on its own tints (2.8 to 3.3).
- **Alternatives rejected:** a second "text" token beside a bright fill color (more churn across components, and white text on the bright fill still fails); lowering the bar.
- **Revisit when:** the brand palette is redesigned (#72), or dark mode gets its own axe pass.

## YYYY-MM-DD - Title

- **Decision:**
- **Why:**
- **Alternatives rejected:**
- **Revisit when:**
