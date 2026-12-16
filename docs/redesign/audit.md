# Audit (baseline, 2026-12-16)

Baseline screenshots: `screens/before/`. Inventory: [`coverage.md`](coverage.md).

## What was wrong

**Whole product**

- Neutral zinc greys and a template orange: correct, but not recognisable.
- Geist everywhere, no display voice.
- No shared motion scale; durations were written per component.

**Panel**

- Today opened with status, mode, Boost, First impression and hubs before anything that
  needed the user. Six cards competed; "needs you" sat below the fold at 760 px.
- The reply card showed the chosen draft twice: once as option 1, once in the edit box.
- A draft that arrived by itself replaced text the user was typing.
- One section title was all caps (spec says sentence case).
- The shell had a 368 px minimum width, so a 320 px panel scrolled sideways.
- At 320 px the reply actions pushed Send outside its card.

**Website**

- The hero explained the product with a screenshot only; nothing human.
- No single visual idea carried from section to section.

## What was right and is kept

- Local-first storage, the `actions` gate, key isolation, the 10-second Autopilot hold.
- Five-tab navigation and the detail stack.
- Arabic right-to-left layout with logical properties and its own typeface.
- Honest copy: no testimonials, no promised results, the Tinder non-affiliation line.

## Reference products

Read for principles only (one dominant action, calm density, product shown in context):
Hinge, Superhuman, Raycast, Linear, Grammarly. No layout, asset or wording was copied.
The other sites named in the brief were not reviewed in this pass.
