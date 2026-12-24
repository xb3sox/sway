# Design

Single source for UI decisions in the YOVLO side panel (browser extension) and, in the
`Web` section, the website and dashboard. The panel part is synced to a
Stitch design system. Values come from the code: `packages/ui/shared/src/styles/` and
`apps/extension/src/modules/yovlo/components/panel/kit.tsx`. If this file and the code
disagree, the code wins and this file gets fixed.

## Direction

- **Feel (3 words):** calm, warm, honest.
- **Direction:** use the hand-lettered wordmark, ink actions, a peach wash and candid photography. Keep photos out of dense controls.
- **Product:** a dating assistant in a narrow browser side panel next to the dating site.
  It sorts chats, drafts replies in the user's voice and tracks dates. The user approves
  every action. Never pushy, never playful at the user's expense.
- **References:** the shipped panel itself (`apps/extension/store-assets/`).

## Canvas

- Side panel, 380 px wide, full height. Single column. No horizontal scroll.
- 16 px page padding. 12 px gap between cards.
- Keep the site switcher, pause control and settings beside the wordmark.
- Today, Chats and Dates stay in the bottom bar. Matches and Insights open from Today.
- Today leads with one next step. Its button names the step and starts it: "Write a reply" writes,
  "Plan the date" opens the planner. Tools for meeting people sit under Matches.
- The reply card has one order: tone, text, Send, Write another / Not like me, other options. The text box is always
  there, with or without a draft or an AI. Words the user typed are never lost: they stay until sent, and can be
  restored when a draft replaces them. They live in memory only (`lib/unsent.ts`).
- Moods are words, never emoji.
- English, Spanish and Arabic in light and dark modes. Use logical spacing for RTL.

## Tokens

| Token            | Light       | Dark        | Use                                                                                                                                                                        |
| ---------------- | ----------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Primary          | `#19181B`   | `#FFFAF5`   | One main action per card, active tab, links                                                                                                                                |
| On primary       | `#FFFFFF`   | `#1B191D`   | Text on primary                                                                                                                                                            |
| Primary tint     | primary 10% | primary 10% | Light fills behind neutral text. Selected cards and active tabs use peach. Never stack two tints under primary text: avatars and pills use the opaque `peach` fill instead |
| Ring             | `#236548`   | `#A0EBC4`   | Green keyboard focus ring                                                                                                                                                  |
| Background       | `#FFFFFF`   | `#1B191D`   | Page: porcelain / obsidian                                                                                                                                                 |
| Card             | `#FFFFFF`   | `#242126`   | Cards                                                                                                                                                                      |
| Foreground       | `#19181B`   | `#FFFAF5`   | Titles and body text: espresso / warm white                                                                                                                                |
| Muted            | `#F7F5F3`   | `#29262D`   | Secondary buttons, segmented track                                                                                                                                         |
| Muted foreground | `#615D65`   | `#CAC4CE`   | Meta lines: time, place, hints                                                                                                                                             |
| Border           | `#EAE6E3`   | `#403C41`   | Card outline, dividers                                                                                                                                                     |
| Success          | `#236548`   | `#A0EBC4`   | Confirmed state text and icon, on success 15% fill                                                                                                                         |
| Danger           | `#B8231B`   | `#FF6467`   | Destructive actions only                                                                                                                                                   |

- **Type:** Plus Jakarta Sans (variable), fallback system sans; IBM Plex Sans Arabic for
  Arabic, with no letter spacing. Card title 14 px / 600. Meta line 12 px / 400 in muted
  foreground with a 12 px leading icon. Button 14 px / 600. Pill 12 px / 500. Sentence case
  everywhere, no all caps.
- Use pale peach #FFE5D2 and dark peach #4B332B for selected destinations, the next action and words not sent yet.
- **Peach is not said yet, ink is said.** The reply box is a peach bubble with its tail on your side; once sent it
  is an ink bubble in the thread. Their messages are plain cards with a border.
- **One ink card per screen.** Today's next move is the only filled ink card, with a peach button. In dark mode it flips to
  warm white. On the web dashboard the date goal card plays that part.
- Screen titles are 30 px / 800, so each screen opens with one clear voice.
- Use 16 px cards, round primary controls and a 16 px page inset.
- Reserve the soft gradient for the top of the panel and the website hero.
- **Motion:** tokens `--duration-instant` 100 ms, `-micro` 150, `-component` 220, `-layout` 300,
  `-story` 600; easing `ease-out-soft`. Opacity and transform only; none under reduced motion.
  Rules: `docs/redesign/motion.md`.

Hex values above are the sRGB equivalents of the `orange` theme's `oklch` tokens in
`packages/ui/shared/src/styles/themes/variables.css` (generated from
`packages/ui/shared/src/styles/themes/colors/orange.ts`); `#RRGGBBAA` carries alpha. The
panel's `VITE_THEME_COLOR` defaults to `orange` (`apps/extension/env.config.ts`). The existing theme key preserves the user’s saved selection.
`apps/extension/src/modules/yovlo/design-md.test.ts` fails when a hex cell here drifts from
the theme; tint rows are not checked.

## Components

- **Segmented control:** muted track; the selected segment is a raised pill in the page background with a
  count ("Upcoming 1").
- **Card:** avatar (44 px circle, primary tint, initial in primary), then a text column
  (title, meta lines), then a state pill on the trailing edge. A button row sits under it.
- **Pill tones:** muted (waiting), primary (needs the user), success (done), danger.
- **Buttons:** primary (solid ink or white) for the one main action; secondary (muted fill) for
  everything else. Small size is 32 px tall. Every size is a pill with 16 px icons.
  Buttons in a row share the width equally.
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
- Use peach to show the active destination and reserve red for warnings.
- Every state is told by words and an icon, never by colour alone.
- Titles truncate before the pill does; meta lines truncate with an ellipsis.
- No fake data. Avatars are initials. No photographs inside the panel.
- Website only: editorial photographs of adults may set a mood (hero, date planning). They are
  generated illustrations, say so in their alt text, and never stand for users, results or
  testimonials.

## Web

Covers the marketing site (`apps/web/src/modules/marketing`) and the dashboard
(`apps/web/src/app/[locale]/dashboard`). Tokens, voice and the rules above apply unchanged,
except where this section names an exception for wide pages. There are two: the type scale
below replaces the panel sizes, and the hero has its own depth (see Depth and motion).

### Canvas

- Content width 1152 px max (`max-w-6xl`), 24 px side padding, 16 px under 640 px.
- Section rhythm: 96 px between sections on desktop, 64 px on mobile. One idea per section.
- Body text 16 to 18 px, 65 characters per line at most. Headings use `text-balance`.
- Light and dark, English, Spanish and Arabic. Arabic mirrors the layout: logical classes
  only (`ms-`, `ps-`, `start-`, `text-start`), directional icons flip.

### Type

| Role            | Size (desktop / mobile) | Weight | Tracking |
| --------------- | ----------------------- | ------ | -------- |
| Display (hero)  | 72 / 34 px, fluid       | 800    | -3%      |
| Section heading | 40 / 28 px              | 600    | -2%      |
| Card title      | 18 px                   | 600    | 0        |
| Body            | 18 / 16 px              | 400    | 0        |
| Meta, captions  | 14 px                   | 400    | 0        |

Plus Jakarta Sans throughout. Sentence case, also on badges and buttons. One display heading per page.

### Landing page order

1. **Hero:** what it is in one line, one sentence of how, one primary button (install), one
   quiet link. A photo beside or above it, with a small coded draft card on desktop.
2. **How it works:** three steps, each with a real capture of that step.
3. **Features:** a bento grid, four to six cells, two sizes at most. Each cell shows the
   feature working (a capture or a live component), not an icon with a paragraph.
4. **Privacy:** what stays on the device and what is sent, as a plain two-column list.
5. **Safety:** the Tinder risk said plainly, with a link to `/safety`.
6. **Pricing:** the two plans; details on `/pricing`.
7. **FAQ**, then one closing call to action that repeats the hero button.

No testimonials, logo walls, user counts or star ratings until real ones exist
(`marketing/BRAND.md`, proof points). The non-affiliation line stays in the hero and footer.

### Depth and motion

- Flat, as in the panel: 1 px borders, no glass, no card shadows.
- One exception, the hero: a flat peach panel, a photo that fades into it, and one raised
  draft card (shadow and blur). No other gradients.
- Motion is an entrance (opacity and up to 16 px of translate, 200 to 400 ms, ease-out, once
  per element) or a product demo. No parallax, no scroll-linked animation, no auto-playing
  carousel other than the product demos below, no marquee, no cursor effects.
- Product demos: a feature card may loop a short coded mini-UI of the panel (drafts, the
  10-second window, the AI order). It shows real behaviour and the sample chat from the
  captures, runs only while on screen, has a pause button, and rests on a complete frame.
  Its stage may carry a 1 px dot grid.
  How it works plays real captures in turn the same way; picking a step stops
  the loop on it.
- Under reduced motion every element renders in its end state and demos start paused.
- Hover: border or background step, 150 ms. Nothing moves on hover except a 1 px lift on
  primary buttons.

### Pricing

- One primary button on the page, on the plan we recommend. The other plan is secondary.
- A badge needs a fact behind it. No "most popular" before there is sales data.
- Price, period, trial length and refund link sit together above the feature list.
- The account selector shows only when the signed-in user belongs to an organisation.

### Dashboard

- Personal dashboard: quiet 14 rem sidebar, direct page links, mobile drawer mirrored in RTL, consistent 56 px header. Use a 1240 px content width, compact shared metric strip, primary interactive activity chart with explicit metric filters, compact goal and upcoming summary, and small last-sync strip. Plus trend uses a distinct area chart. Free and Plus use actual plan features. Security shows recognizable device labels with details on demand. No fake metrics, and no separate library.
- Every list, table and chart has empty, loading (skeleton, same layout), error (what
  failed, retry) and success states. Empty states follow the panel's `EmptyState` spec.
- Charts use the theme tokens, label axes with words and units, and never rely on colour
  alone. Numbers are real or absent; no sample data.

### Component sources

- First `packages/ui/web` (shadcn/ui, style `base-vega` on Base UI).
- Then registries that ship a Base UI version or use no primitive library. Each new source
  needs a line in `DECISIONS.md`, installs as source into `packages/ui/web`, and is checked
  for: no `@radix-ui/*` import, logical (RTL-safe) classes, reduced-motion handling, an MIT
  or equally permissive licence. Paid tiers need the owner's yes.
- Not allowed: effects that exist to impress (beams, meteors, spotlight cursors, 3D tilt,
  animated gradients). They break "calm" and the motion rule.

### References

Patterns to study, not to copy: `vibrant.design` section pages (hero, bento, pricing, CTA),
Mobbin (dashboard and onboarding flows), `saasui.design` (empty states, settings, pricing).
The product itself stays the main reference: `apps/extension/store-assets/`.

### Review checklist

A change to a web page passes when each line is true: one display heading; one primary
button per view; real captures only; sentence case; logical classes only; states covered;
motion is entrance-only and off under reduced motion; 0 axe violations; LCP, INP and CLS
within `CONSTRAINTS.md`; en, es and ar checked, ar in RTL.
