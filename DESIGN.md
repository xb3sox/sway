# Design

Layout and motion for the YOVLO side panel (browser extension) and, in the `Web` section, the
website and dashboard. Colors, type, shapes, components and voice live in
[`docs/BRAND.md`](docs/BRAND.md).

## Direction

- **Feel (3 words):** calm, warm, honest.
- **Direction:** the hand-lettered wordmark, ink actions, white pages (near black in dark), and peach only for what
  is not sent or not confirmed yet.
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

## Colors, type, shapes and components

All in [`docs/BRAND.md`](docs/BRAND.md): the peach rule, the color table with token names, type
faces, shapes, icons and one rule per component. Voice too. Do not copy values here.

- **Panel type sizes:** screen title 30 px / 800, card title 14 px / 600, meta line 12 px / 400 with a
  12 px leading icon, button 14 px / 600, label 12 px / 500. No letter spacing in Arabic.
- **Panel controls:** small buttons are 32 px tall with a 44 px tap area, icons 16 px. Buttons in a row
  share the width equally.
- **Two-way switch:** grey track; the selected side is a raised pill with a count ("Upcoming 1").
- **Row or card of a person:** avatar (44 px circle), then title and meta lines, then a state label at
  the trailing edge. A button row sits under it.
- **Empty state** (`EmptyState` in the panel kit): dashed 1 px border, `rounded-xl` radius,
  32 px vertical / 16 px side padding, 12 px gap, centred. A 24 px icon in ink, then
  one line of 14 px quiet text that says what will show here, then at most one small button as
  the way forward. Never a blank screen.

## Motion

Tokens live in `packages/ui/shared/src/styles/globals.css`.

| Token                  | Value                            | Use                                                  |
| ---------------------- | -------------------------------- | ---------------------------------------------------- |
| `--duration-instant`   | 100 ms                           | Press feedback                                       |
| `--duration-micro`     | 150 ms                           | Hover, toggles, chevrons                             |
| `--duration-component` | 220 ms                           | Menus, cards, disclosure                             |
| `--duration-layout`    | 300 ms                           | Screen and list changes                              |
| `--duration-story`     | 600 ms                           | Website storytelling (the line may take up to 1.6 s) |
| `ease-out-soft`        | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances                                            |
| `ease-in-out-soft`     | `cubic-bezier(0.65, 0, 0.35, 1)` | Drawn lines, moves                                   |

- Transform and opacity only. No layout properties.
- Nothing delays an action the user repeats (send, pick, switch tab).
- Loops run only on screen, have a pause control and rest on a complete frame.
- Under reduced motion: end state, no fades, loops start paused.
- One library: `motion` (already a dependency). CSS transitions first.

### Built

| Piece             | Where                                                         | Behaviour                                                                                                                                         |
| ----------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Connecting line   | `apps/web/.../home/connecting-line.tsx`                       | Draws once when on screen; static under reduced motion                                                                                            |
| Product demo loop | `apps/web/.../home/demo-loop.tsx`                             | Shared hook and pause button for hero frame, steps and feature demos                                                                              |
| Live edge         | `apps/extension/src/assets/styles/globals.css` (`yovlo-live`) | Existing; marks running automation                                                                                                                |
| Screen enter      | `apps/extension/src/modules/yovlo/app.tsx` (`yovlo-screen`)   | Tab: fade + 4 px rise, 150 ms. Detail: from inline-end 12 px, 220 ms. Back: from inline-start. Enter only, RTL mirrored, no transform left behind |
| Scroll restore    | `app.tsx` (`scrolls`, `restore`)                              | Back returns to the scroll offset the detail was opened from                                                                                      |
| Draft replacement | `chat.tsx` `Suggestion` (`yovlo-swap-a/b`)                    | Box text fades 0.4 to 1 in 220 ms when a draft or option replaces it; never on typing                                                             |
| Send confirmation | `chat.tsx` `SendState` (`yovlo-pop`)                          | The sent check scales 0.8 to 1 once                                                                                                               |
| Press feedback    | extension `globals.css` (`yovlo-press`)                       | `scale(0.985)` on `:active`, 100 ms; apply per control                                                                                            |

Not built: list-to-chat continuity. Some components still use literal durations; move them to the
tokens when you touch them.

## Rules

- Components come from `packages/ui` (shadcn/ui) and the panel kit. No one-off styles.
- Every screen: empty, loading, error and success states.
- WCAG 2.2 AA: contrast, focus ring, keyboard path, reduced motion.
- One primary button per card at most.
- Peach only for what is not sent or not confirmed yet; red only for stop; green only for confirmed.
- Every state is told by words and an icon, never by colour alone.
- Titles truncate before the pill does; meta lines truncate with an ellipsis.
- No fake data. Avatars are initials. No photographs inside the panel.
- Website: the product itself is the picture. Rules: `docs/BRAND.md`, Pictures.

## Web

Covers the marketing site (`apps/web/src/modules/marketing`) and the dashboard
(`apps/web/src/app/[locale]/dashboard`). Tokens, voice and the rules above apply unchanged,
with one exception for wide pages: the type scale below replaces the panel sizes.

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
   quiet link. The real panel beside it, with a sample draft that says it is a sample.
2. **How it works:** three steps, each with a real capture of that step.
3. **Features:** a bento grid, four to six cells, two sizes at most. Each cell shows the
   feature working (a capture or a live component), not an icon with a paragraph.
4. **Privacy:** what stays on the device and what is sent, as a plain two-column list.
5. **Safety:** the Tinder risk said plainly, with a link to `/safety`.
6. **Pricing:** the two plans; details on `/pricing`.
7. **FAQ**, then one closing call to action that repeats the hero button.

No testimonials, logo walls, user counts or star ratings until real ones exist
(`docs/BRAND.md`, proof points). The non-affiliation line stays in the hero and footer.

### Depth and motion

- Flat, as in the panel: 1 px borders, no glass, no card shadows.
- No washes and no gradients, also not in the hero.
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

- Before the store launch the empty dashboard says that YOVLO is not out yet and what will show.

### Cookie banner

- It is a bar at the bottom, and the page ends where it starts: the body scrolls
  above it, so it never covers a button or a focused field (`consent-root.tsx`, `globals.css`).
- Back, Forward and a reload keep the reader's place, as they do without the bar.
- It takes at most half of the screen and scrolls inside; button texts wrap. Under 320 px the buttons stack.
- From 768 px the words and the buttons sit side by side.
- Customize, Reject all and Accept all look the same. Declining is never harder than accepting.
- An open dialog or menu sits above it.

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
