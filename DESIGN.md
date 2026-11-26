# Design

Single source for UI decisions in the YOVLO side panel (browser extension); synced to a
Stitch design system. Values come from the code: `packages/ui/shared/src/styles/` and
`apps/extension/src/modules/sway/components/panel/kit.tsx`. If this file and the code
disagree, the code wins and this file gets fixed.

## Direction

- **Feel (3 words):** calm, warm, honest.
- **Product:** a dating assistant in a narrow browser side panel next to the dating site.
  It sorts chats, drafts replies in the user's voice and tracks dates. The user approves
  every action. Never pushy, never playful at the user's expense.
- **References:** the shipped panel itself (`apps/extension/store-assets/`).

## Canvas

- Side panel, 380 px wide, full height. Single column. No horizontal scroll.
- 16 px page padding. 12 px gap between cards.
- Header at the top (logo, goal chip, pause, theme, settings). Bottom tab bar with five
  tabs: Today, Matches, Chats, Dates, Insights.
- Light and dark. English (left to right) and Arabic (right to left).

## Tokens

| Token            | Light     | Use                                                |
| ---------------- | --------- | -------------------------------------------------- |
| Primary          | `#F2490C` | One main action per card, active tab, logo         |
| On primary       | `#FFF7ED` | Text on primary                                    |
| Primary tint     | `#FDE3DA` | Avatar fill, active tab pill, goal chip            |
| Background       | `#FFFFFF` | Page and cards                                     |
| Foreground       | `#09090B` | Titles and body text                               |
| Muted            | `#F4F4F5` | Secondary buttons, segmented track                 |
| Muted foreground | `#71717B` | Meta lines: time, place, hints                     |
| Border           | `#E4E4E7` | Card outline, dividers                             |
| Success          | `#2F8F5B` | Confirmed state text and icon, on a `#E4F0E8` fill |
| Danger           | `#E7000B` | Destructive actions only                           |

- **Type:** Geist, fallback system sans. Card title 14 px / 500. Meta line 12 px / 400 in
  muted foreground with a 12 px leading icon. Button 14 px / 500. Pill 12 px / 500.
  Sentence case everywhere, no all caps.
- **Radius:** card 12 px, button 8 px, pill and avatar fully round.
- **Spacing:** 4 px base; 12 px card padding and card gap; 16 px page padding.
- **Depth:** flat. 1 px borders. No gradients, no glass, no shadows on cards.
- **Motion:** 150 to 250 ms, ease-out, opacity and transform only; none under reduced motion.

Hex values above are the sRGB equivalents of the `oklch` tokens in the theme file, read
from the rendered panel. Success and primary tint are approximate.

## Components

- **Segmented control:** muted track; the selected segment is a primary filled pill with a
  count ("Upcoming 1").
- **Card:** avatar (40 px circle, primary tint, initial in primary), then a text column
  (title, meta lines), then a state pill on the trailing edge. A button row sits under it.
- **Pill tones:** muted (waiting), primary (needs the user), success (done), danger.
- **Buttons:** primary (filled orange) for the one main action; secondary (muted fill) for
  everything else. Small size is 32 px tall. Buttons in a row share the width equally.
- **Empty state:** dashed 1 px border, 12 px radius, centred icon in primary, one line of
  text, at most one secondary button.

## Rules

- Components come from `packages/ui` (shadcn/ui) and the panel kit. No one-off styles.
- Every screen: empty, loading, error and success states.
- WCAG 2.2 AA: contrast, focus ring, keyboard path, reduced motion.
- One primary button per card at most.
- Orange means action or "you are here". It is never a warning colour.
- Every state is told by words and an icon, never by colour alone.
- Titles truncate before the pill does; meta lines truncate with an ellipsis.
- No fake data, no stock photos of people. Avatars are initials.
