# SWAY — Design System

## Identity

- **Name:** SWAY
- **Tagline:** Dating, with better direction.
- **Personality:** Intelligent, warm, confident, sophisticated, human, trustworthy, discreet.
- **Voice:** Natural never robotic; confident never arrogant; helpful never pushy; modern never overly technical; friendly never childish.
- **References:** Linear (precision/calm), Duolingo (friendly progress), Notion (content clarity), Apple (restraint), Hinge (human warmth).

## Logo

Custom flowing **S** mark built from two interlocking arcs — connection, movement, interaction. Legible at 16px, works monochrome and color, standalone icon and wordmark lockup. Assets: `apps/web/public/brand/` (`icon.svg`, `wordmark.svg`, `wordmark-mark.svg`).

## Color

Token source of truth: `packages/ui/shared/src/styles/themes/colors/violet.ts` (theme `violet`), regenerated into `variables.css` by `pnpm -F @workspace/ui build`.

| Role                    | Light     | Dark                  |
| ----------------------- | --------- | --------------------- |
| Primary (violet)        | `#8B5CF6` | `#A78BFA`             |
| Foreground (midnight)   | `#111827` | `#FAFAF9`             |
| Background (warm white) | `#FAFAF9` | `#111827`             |
| Muted secondary text    | `#6B7280` | `#9CA3AF`             |
| Lavender accents        | `#C4B5FD` | `#8B5CF6`             |
| Light violet surfaces   | `#F5F3FF` | `#1E1B4B`-tinted card |

Semantic tokens only in components (`bg-primary`, `text-muted-foreground`…). No raw hex in UI code.

## Typography

Geist Sans (UI), Geist Mono (rare/code). Clear hierarchy: 3 heading sizes max per screen, generous line-height on Arabic (RTL). Typeset tokens from `@workspace/ui-web/globals.css` (`typeset.css`).

## Layout language

Premium minimalism. Refined spacing scale, rounded corners (`--radius` 0.65rem base), soft shadows, subtle 150–250ms transitions, restrained gradients (single violet wash max, never decorative glassmorphism). Light and dark modes equally first-class.

## App surfaces

- **Shell:** desktop sidebar / mobile bottom tabs — exactly 4 destinations (Today, Discover, Conversations, Dates) + Settings. One primary action per screen.
- **Cards:** match cards are photo-led with shared-interest chips; date cards show status pill (proposed/accepted/confirmed/cancelled) + activity icon.
- **Chat:** composed bubbles with inline AI suggestion tray (one-tap rewrite/approve/edit), memory indicator dot on AI-informed suggestions.
- **Next Best Action card:** action title, "why" line, draft preview, Approve (primary) / Edit / Skip / Remind-later row.
- **Empty states:** illustration + one-line explanation + single CTA.
- **AI transparency:** every AI output shows provider/engine badge; heuristic fallback is labeled honestly ("Rule-based assistant — configure an AI provider for richer help").

## Accessibility

WCAG AA contrast both themes; visible focus rings (`--ring`); 44px touch targets on mobile; all icons aria-labeled or decorative; RTL mirrored layouts via `dir` attribute; reduced-motion respected.

## Quality bar (per screen)

Understandable in 3 seconds · next action obvious · text shorter than the visual alternative · calm and premium. If not: simplify.
