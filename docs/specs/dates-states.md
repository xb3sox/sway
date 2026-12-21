# Dates screen: three card states

Stage: Design. No code changes in this step.

## Problem

`apps/extension/src/modules/yovlo/components/screens/dates.tsx` formats `date.when` with
`Intl.DateTimeFormat`. When `when` is text that is not a date-time (seen with "Sat 7 pm"),
`format` throws and the whole panel shows "Something went wrong". The screen has no design
for a date whose day is not known.

## Goal

One Dates screen that shows every card state clearly, so a bad or missing time is a
normal state, not a crash.

## States (upcoming tab)

| State       | When                                | Meta line              | Pill                | Buttons                                  |
| ----------- | ----------------------------------- | ---------------------- | ------------------- | ---------------------------------------- |
| Confirmed   | stage is confirmed, `when` is valid | "Sat, Nov 28, 7:00 PM" | success "Confirmed" | secondary "Open chat"                    |
| Proposed    | stage is proposed, `when` is valid  | "Sun, Nov 29, 6:30 PM" | muted "Proposed"    | primary "Confirm", secondary "Open chat" |
| Day not set | `when` is missing or cannot be read | "Day not set"          | muted "Proposed"    | primary "Set day", secondary "Open chat" |

- "Day not set" uses the existing `dates.noDay` text. "Set day" opens the existing plan-date screen.
- Place line shows only when a place is stored.
- Order: confirmed and proposed by time, soonest first; "Day not set" cards last.

## Acceptance (for the Build stage)

- A stored `when` that is not a valid date-time renders the "Day not set" card. The panel never shows the error page for it.
- Each state is readable without colour (icon + words).
- Works at 380 px wide, light and dark, English and Arabic.
- Unit test for the formatter guard; one Playwright check for the three states.

## Out of scope

Editing dates inline, reminders, calendar export.

## Design evidence

- Design system: `DESIGN.md`.
- Stitch screen and the visual review notes: `docs/design/dates-states/`.
