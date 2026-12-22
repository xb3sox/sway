# Motion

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

## Rules

- Transform and opacity only. No layout properties.
- Nothing delays an action the user repeats (send, pick, switch tab).
- Loops run only on screen, have a pause control and rest on a complete frame.
- Under reduced motion: end state, no fades, loops start paused.
- One library: `motion` (already a dependency). CSS transitions first.

## Built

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

## Not built yet

List-to-chat continuity, scroll-linked website story. Existing components still use literal
durations; moving them to the tokens is part of each screen's pass.
