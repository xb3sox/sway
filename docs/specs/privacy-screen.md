# Spec: "Your data" in Settings

Pilot feature for the shared 8-stage pipeline.

## Problem

Settings → App → Privacy & data says "Everything is stored only in this browser" and offers "Delete all data", but never shows **what** is stored. Store reviewers and users have to take it on trust.

Found while reading the code: `storage.clearAll()` leaves the usage-sharing consent (`local:telemetryConsent`) behind, so "Delete all data" does not reset it.

## Goal

A user can see, in one glance, what YOVLO holds and where it lives, right above the delete button.

## Scope

1. A "Your data" card in the Privacy & data section listing five kinds of data, each with a live count and where it lives:

   | Kind         | Count                 | Where                                                                |
   | ------------ | --------------------- | -------------------------------------------------------------------- |
   | Chats        | conversations stored  | This browser                                                         |
   | Activity     | activity log entries  | This browser; "Synced to your account" when sync is on and signed in |
   | Your profile | 1 if imported, else 0 | This browser                                                         |
   | Taste        | learned traits        | This browser                                                         |
   | AI keys      | provider keys saved   | This browser (never shown, never synced)                             |

2. "Delete all data" also clears the usage-sharing consent.

## Out of scope

- Export/download of data.
- Changing what is synced (`toSnapshot` is untouched).
- Any change to automation behaviour.

## Rules

- Counts only. Never names, message text or key values.
- "Synced" is shown only for data `toSnapshot` really uploads (activity), and only when `settings.cloudSync` is on and a user is signed in.
- A count of 0 shows "None", not "0".
- English and Arabic strings; Spanish file mirrors English like the rest of that file.
- Uses the existing panel kit (`Card`, `SettingRow`, `Pill`); no new dependency.

## Done when

- `summarizeData` unit tests pass (empty state, counts, synced vs device).
- `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test` pass.
- The card renders in the built extension's side panel in English and Arabic (RTL), with a screenshot.
