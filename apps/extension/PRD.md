# SWAY: PRD

One AI dating copilot in your browser, starting with Tinder. Chrome/Edge side panel. Local-first, Arabic and English.

**North star:** more confirmed dates, less effort.

## Product

Panel: Today · Matches · Chats · Dates · Insights, plus Settings, a 5-step first run, chat detail and plan date.

1. **Easy onboarding**: language, import your profile read-only, goal and deal-breakers, chat style, mode. Taps only. A dates goal with a deadline shows progress in the header.
2. **Modes**: Manual, Copilot (default) and Autopilot are presets of four actions (swipe, chat, follow-up, ask out), each Auto, Ask or Off, editable in Settings. Autopilot needs a second tap to enable. One master **Pause everything**.
3. **Drafts in your voice**: openers for new matches, replies, one follow-up for quiet chats. You edit, regenerate, or mark "Not like me"; the last 5 rejections steer later drafts.
4. **Photos for openers** (opt-in, off by default): a match's main photo is noted once, for places, activities and pets only. Notes about the person are dropped. An opener waits at most 8 seconds for a note.
5. **Draft guard**: drafts that sound like AI, comment on looks, invent photos or push off-app ("call me") are retried once, then dropped.
6. **Memory** (local): your style, openers that got replies, and per-match interests, date ideas and red flags. Every draft uses them.
7. **Needs you**: Today lists chats by next move: confirm a date, send a ready reply, ask out, reply, revive.
8. **Dates**: warm chats get an ask-out draft with a concrete plan. Plan a date writes the invitation. A yes surfaces **Confirm date**; confirmed dates count toward your goal and Insights.
9. **Safety**: flags phone numbers, off-app pushes (WhatsApp, Telegram, Snapchat, Instagram), money, crypto, pressure and links, in English and Arabic. Flagged chats sort first, get no auto-sends, and can be marked safe. Auto-swipe passes deal-breakers and scam bios.
10. **Sending**: messages go through an outbox to the Tinder tab. One SWAY send per chat per 10 minutes; a send is logged only once Tinder shows it.
11. **Auto-swipe** (Swipe = Auto, on in Autopilot): likes, passes deal-breakers and scam bios, human-paced, daily cap of 25, 50 or 100.
12. **Insights**: last 7 days from the activity log only (swiped, sent, dates confirmed, openers answered, what is working, your style). No estimates.

## Not doing

Judging people on looks, body or ethnicity; pushing chats off-app; claiming automation is safe. Tinder may restrict automation, and SWAY says so.

## How it works

- **Sync**: the content script reads Tinder's list and open threads into `chrome.storage`. Triage and scam flags are deterministic and local.
- **AI**: Auto tries built-in, then Ollama, then an OpenAI-compatible key, then SWAY Cloud (paid plan only). No AI, no draft. Setup is in the README.
- **Data**: `chrome.storage` by default. Nothing leaves the device except calls to the AI you configured, plus two opt-ins: SWAY Cloud drafts (the prompt goes to SWAY's API and its AI provider) and Sync (goal, dates and activity counts, never names or chats, to `sway_snapshot`; turning it off deletes the copy).
- **Account** (optional): TurboStarter auth + billing. `SWAY_CLOUD_AI` is a Premium feature checked on the server (`/api/sway`).
- **Kill switches**: flags `sway-automation` and `sway-photo-openers` (applied when the panel opens).
- **Analytics**: counts per action and mode changes only, via `@workspace/analytics-extension`.

## Decision (2026-11-22)

Local-first extension only, no backend. Ship to 30 to 50 testers (TESTERS.md); measure confirmed dates and trust. A paid tier may come later via TurboStarter (auth, Stripe, Postgres sync); no other infrastructure until a metric demands it. Autopilot stays opt-in and local.

## Decision (2026-11-23)

SWAY moved into the TurboStarter monorepo. Local-first stays the default; the account, SWAY Cloud, Sync and the web dashboard (`/dashboard/sway`) are opt-in. Update the privacy policy before shipping Cloud or Sync.
