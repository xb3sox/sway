# UX/UI review and SWOT (2026-12-21)

How this review was done: every panel screen was captured at 320 and 380 px, in light and dark, English and Arabic, using `store-assets/src/capture.cjs --matrix --axe`. The captures were checked against a 15-point heuristic list. That list is drawn from NN/g (empty states, response times, progressive disclosure), Laws of UX (Hick's law), Material 3 (navigation bar, badges, motion), Shape of AI (variations, regenerate, verification, footprints, data ownership) and WCAG 2.2 AA. These sources gave principles only: no layout, asset or wording was copied.

## Who it is for and what they need

The user is someone dating on Tinder Web with the panel open beside it.

- They want three things, in this order:
  1. know who needs a reply now;
  2. send a good reply fast, in their own voice;
  3. turn chats into dates.
- They need to trust it. That means:
  - nothing leaves the device without their OK;
  - nothing is sent without a tap, unless they chose Auto;
  - a stop control that is always one tap away.

## SWOT

**Strengths**

- Today leads with "Your next move" and one large button. The next action comes before stats.
- The reply card shows one editable draft in a fixed order: text, Send, quiet tools (tone, Write another, Not like me), then the other options. The user always sends.
- Privacy is stated in context:
  - first-run "What YOVLO reads" step;
  - "Opens the chat in Tinder and sends it";
  - Auto / Ask / Off for each action.
- Accessibility is solid:
  - axe finds 0 violations across 88 views;
  - 44 px tap targets;
  - Arabic is fully mirrored with its own typeface;
  - reduced motion is respected.
- It uses one accent colour and a small type scale, and the tabs have icons and labels.

**Weaknesses (found, and fixed in this pass)**

1. **Two filled primaries on a screen.** Segmented controls (Chat/Memory, Upcoming/Past, Auto/Ask/Off, language) used the same filled orange as the main button. Now the selected segment is a calm raised pill, and orange is kept for the one main action.
2. **Header noise.** There were three bare icons (pause, theme, settings) plus a globe chip that only switched sites, while only Tinder exists. Now:
   - the site chip shows only when two or more sites are on;
   - the theme toggle moved to **Settings → App → Appearance**, which also gains a **System** option;
   - pause is a labelled pill ("Pause" / "Resume"), so the stop control is obvious.
3. **Cramped status card at 320 px.** "Coaching only" broke into fragments next to its button. The card now wraps, and its button is outlined so it doesn't compete with "Your next move".
4. **Redundant badge.** "Reply to Lina is ready" also showed a "Ready" pill, which cut off the title at 320 px. The pill is now dropped where the title already says it.
5. **Names cut off on Dates.** "Date with Alexandra-…" lost the name. Date titles now wrap instead.
6. **Options page alignment.** The locale, theme and account icons floated in the middle of a wide page. They now align with the content column.

**Opportunities (next, not done here)**

- First run, step 3, puts Tinder, profile import and the full AI list on one screen. Split it: connect Tinder first, then preselect a recommended AI. End the first run on a real draft for a real match, not on "Finish".
- Reply card: show the "why" behind a draft, collapsed by default (for example "Based on: her hiking photo"). Make "2 other options" preset variations (Warmer, Shorter, Ask a question).
- Use list skeletons, not empty text, while the first sync runs.
- After any automatic action, show an Undo toast that links to the activity log.

**Threats**

- Tinder changes its pages. Mitigations: the DOM canary pauses Auto, and the `yovlo-automation` kill switch can turn it off for everyone.
- Trust: a single surprise auto-send could lose the user. The default stays Copilot (the user taps Send), and the pause pill is always visible.
- Long translated strings at 320 px (Spanish is the longest). Check every change in all three languages before release.

## Verification for this pass

- `pnpm --filter extension test`: 533 tests pass. Typecheck, oxlint and `pnpm format` are clean.
- axe (WCAG 2.2 AA), 88 views (22 states × light, dark × English, Arabic at 320 px): 0 violations.
- Panel captures were reviewed at 320 px: Today (en light, ar dark), Dates, Settings → App, Chat, and the options page.
