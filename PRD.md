# SWAY — PRD

One AI dating copilot in your browser, starting with Tinder. Chrome/Edge side panel. Fully local, Arabic + English.

**North star:** more confirmed dates, less effort.

## Features

1. **Smart onboarding (no typing)** — language → import your goal ("Looking for") and interests from your own Tinder profile (read-only) → goal in two taps (dates × timeframe) → AI check.
2. **Personal memory** — learned from your synced chats, never uploaded: your style (length, emoji, language), openers that got replies, and per-match facts (auto-generated "About them"). Every draft uses all three.
3. **Smart conversations** — drafts in your voice for every chat that needs one; opener for new matches; one follow-up for quiet chats. Editable before you copy.
4. **Next best move** — one card, one action: confirm a date → send a ready reply → ask someone out → reply → revive.
5. **Date assistant** — warm chats get an "Ask out" draft with a concrete plan from their interests; a "yes" reply surfaces "Date confirmed", which counts toward your goal.
6. **Safety** — flags phone numbers, off-app pushes (Snapchat/Instagram/Telegram/WhatsApp), money requests, crypto/investment pitches, pressure and links, in English and Arabic. Flagged chats go on top, never get drafts or auto-sends; you can mark one safe.
7. **Learning from outcomes** — "Not my style" on a draft regenerates it and is remembered (last 5 rejections steer future drafts); the Impact card counts confirmed dates, drafts used and minutes saved — the validation metrics for early testers.
8. **Autopilot (opt-in)** — auto-send (second-tap confirm), smart auto-swipe (likes; passes deal-breakers and scam bios; human-paced; session cap), per-chat pause, master pause.

## Not doing

Judging people on looks, body or ethnicity; pushing chats off-app; undisclosed claims that automation is safe. Tinder may restrict automation — SWAY says so where it matters.

## How it works

- **Sync**: the content script reads the open Tinder thread into `chrome.storage`; triage is deterministic and local.
- **AI**: Ollama → OpenAI-compatible key → browser built-in AI (best configured first). No AI, no draft — never canned text.
- **Data**: `chrome.storage` only. Nothing leaves the device except calls to the AI provider you configured.

## Architecture decision (2026-11-22)

- **Now:** local-first extension only — no backend. Ship to 30–50 testers (see TESTERS.md); measure confirmed dates, trust, time saved.
- **Paid tier (later):** TurboStarter (already owned) for auth, Stripe and Postgres sync. No Supabase, Workflow SDK, Dexie, vector DB or agent frameworks until a metric demands it.
- **Autopilot:** stays opt-in and local; no "authorized" Tinder API exists to sell it on.
