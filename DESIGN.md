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

| Token            | Light       | Dark        | Use                                                  |
| ---------------- | ----------- | ----------- | ---------------------------------------------------- |
| Primary          | `#B23100`   | `#FF6431`   | One main action per card, active tab, logo           |
| On primary       | `#FFF7ED`   | `#09090B`   | Text on primary                                      |
| Primary tint     | primary 20% | primary 20% | Avatar fill (`bg-primary/20`); pills use primary 10% |
| Ring             | `#F14704`   | `#F14704`   | Focus ring; the brand orange                         |
| Background       | `#FFFFFF`   | `#09090B`   | Page                                                 |
| Card             | `#FFFFFF`   | `#18181B`   | Cards                                                |
| Foreground       | `#09090B`   | `#FAFAFA`   | Titles and body text                                 |
| Muted            | `#F4F4F5`   | `#27272A`   | Secondary buttons, segmented track                   |
| Muted foreground | `#686873`   | `#9F9FA9`   | Meta lines: time, place, hints                       |
| Border           | `#E4E4E7`   | `#FFFFFF1A` | Card outline, dividers                               |
| Success          | `#29744D`   | `#80ED99`   | Confirmed state text and icon, on success 15% fill   |
| Danger           | `#E7000B`   | `#FF6467`   | Destructive actions only                             |

- **Type:** Geist, fallback system sans. Card title 14 px / 500. Meta line 12 px / 400 in
  muted foreground with a 12 px leading icon. Button 14 px / 500. Pill 12 px / 500.
  Sentence case everywhere, no all caps.
- **Radius:** card 12 px, button 8 px, pill and avatar fully round.
- **Spacing:** 4 px base; 12 px card padding and card gap; 16 px page padding.
- **Depth:** flat. 1 px borders. No gradients, no glass, no shadows on cards.
- **Motion:** 150 to 250 ms, ease-out, opacity and transform only; none under reduced motion.

Hex values above are the sRGB equivalents (clipped to sRGB) of the `orange` theme's `oklch`
tokens in `packages/ui/shared/src/styles/themes/variables.css` (generated from
`packages/ui/shared/src/styles/themes/colors/orange.ts`); `#RRGGBBAA` carries alpha. The
panel must be built with `VITE_THEME_COLOR=orange`; the code default is still violet. The
light primary is darker than the brand orange (`#F2490C` in `marketing/BRAND.md`) so white
text on it passes AA. `apps/extension/src/modules/sway/design-md.test.ts` fails when a hex
cell here drifts from the theme; tint rows are not checked.

## Components

- **Segmented control:** muted track; the selected segment is a primary filled pill with a
  count ("Upcoming 1").
- **Card:** avatar (40 px circle, primary tint, initial in primary), then a text column
  (title, meta lines), then a state pill on the trailing edge. A button row sits under it.
- **Pill tones:** muted (waiting), primary (needs the user), success (done), danger.
- **Buttons:** primary (filled orange) for the one main action; secondary (muted fill) for
  everything else. Small size is 32 px tall. Buttons in a row share the width equally.
- **Empty state** (`EmptyState` in the panel kit): dashed 1 px border, `rounded-xl` radius,
  32 px vertical / 16 px side padding, 12 px gap, centred. A 24 px icon in primary, then
  one line of 14 px text in muted foreground that says what will show here, then at most
  one small button as the way forward. Never a blank screen. Dark uses the same layout
  with the dark tokens.

## Voice

Copy follows `marketing/BRAND.md`: voice (plain, warm, honest) and the "Words we never use"
list. Sentence case, short lines, no promises of matches or dates.

## Rules

- Components come from `packages/ui` (shadcn/ui) and the panel kit. No one-off styles.
- Every screen: empty, loading, error and success states.
- WCAG 2.2 AA: contrast, focus ring, keyboard path, reduced motion.
- One primary button per card at most.
- Orange means action or "you are here". It is never a warning colour.
- Every state is told by words and an icon, never by colour alone.
- Titles truncate before the pill does; meta lines truncate with an ellipsis.
- No fake data, no stock photos of people. Avatars are initials.
