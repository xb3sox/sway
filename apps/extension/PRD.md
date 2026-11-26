# YOVLO: PRD

One AI dating copilot in your browser, starting with Tinder. Chrome/Edge side panel. Local-first, Arabic and English (Spanish strings exist but are not offered yet). Code and packages still say SWAY.

**North star:** more confirmed dates, less effort.

## Product

Panel: Today · Matches · Chats · Dates · Insights, plus Settings (goal, me, safety, app), a 5-step first run, chat detail and plan date.

1. **Onboarding**: welcome and language, connect Tinder (imports your profile read-only), who you want and deal-breakers, chat style, mode. Taps only. The goal is one tap plus optional words; no counts or deadlines.
2. **Modes**: Copilot (default) and Autopilot are presets of four actions: swipe (Auto or Off), chat, follow-up and ask out (each Auto, Ask or Off). Editing any action makes it Custom. Autopilot needs a second tap. One **Pause** in the header. Autopilot messages new matches, ongoing chats or both.
3. **Drafts in your voice**: openers, replies and one follow-up for quiet chats, with three options and a per-draft flavor. Edit, regenerate, or mark "Not like me"; the last 5 rejections and the last 5 edits steer later drafts.
4. **Photos for openers** (opt-in, off by default): a match's main photo is noted once (places, activities, pets only; notes about the person are dropped). An opener waits at most 8 seconds for a note.
5. **Draft guard**: drafts that sound like AI, comment on looks, invent photos, push off-app (except the contact you chose to ask for) or use the wrong language are retried once, then dropped.
6. **Memory** (local): your style, openers that got replies, per-match interests, date ideas and red flags, and coach notes.
7. **Needs you**: Today lists up to 3 chats by next move: confirm a date, send a ready reply, ask out, reply, revive.
8. **Dates**: warm chats get an ask-out draft. The ask can be a date, your number, Snapchat or Instagram (your own handles). Plan a date writes the invitation. A yes surfaces **Confirm date**; confirmed dates count in Insights.
9. **Safety**: flags phone numbers, off-app pushes (WhatsApp, Telegram, Snapchat, Instagram), money, crypto, investment, pressure and links, in English and Arabic. Flagged chats sort first, get no auto-sends, and can be marked safe.
10. **Sending**: through an outbox to the Tinder tab. One send per chat per 10 minutes; logged only once Tinder shows it. The tab glows while YOVLO acts.
11. **Auto-swipe** (Swipe = Auto): likes cards that fit, passes deal-breakers, scam bios and your learned taste. Human-paced, daily cap 25, 50 or 100, optional free Super Likes on top fits. Visits Explore categories when the stack runs out. Stops when Tinder's like limit hits and resumes after.
12. **Insights**: last 7 days of the activity log (swiped, sent, dates confirmed), plus openers answered, what works and your style from stored chats. No estimates. Today shows a Boost timing tip.
13. **Your data**: Settings shows what YOVLO stores; **Delete all data** wipes everything on this device. The synced copy is deleted separately (best effort).

## Not doing

Judging people on looks, body or ethnicity; pushing chats off-app unasked (sharing your own number or handle is only drafted when you choose that ask); claiming automation is safe. Tinder may restrict automation, and YOVLO says so.

## How it works

- **Sync**: the content script reads Tinder's list and open threads into `chrome.storage`. Triage and scam flags are deterministic and local.
- **AI**: Auto tries only what you set up, in your saved order. Default order: hosted keys (OpenAI, Anthropic, Gemini, Groq, OpenRouter and others), Ollama, Chrome's built-in model, SWAY Cloud. Arabic moves built-in to the end. No AI, no draft.
- **Data**: `chrome.storage`; AI keys sit in a separate IndexedDB store the Tinder tab can't read. Nothing leaves the device except AI calls: drafts send the prompt (names and recent chat text) to the AI you set up, and for signed-in Premium users in Auto that includes SWAY Cloud (SWAY's API and its AI provider). Sync is a separate opt-in: goal, dates and activity counts, never names, chats or places, to `sway_snapshot`; turning it off deletes the copy.
- **Account** (optional): TurboStarter auth + billing. `SWAY_CLOUD_AI` is a Premium feature checked on the server (`/api/sway`). Dashboard at `/dashboard/sway`.
- **Kill switches**: flags `sway-automation` and `sway-photo-openers` (applied when the panel opens).
- **Analytics**: activity counts, onboarding and mode changes only, via `@workspace/analytics-extension`.

## Decision (2026-11-22)

Local-first extension only, no backend. Ship to 30 to 50 testers (TESTERS.md); measure confirmed dates and trust. A paid tier may come later via TurboStarter (auth, Stripe, Postgres sync); no other infrastructure until a metric demands it. Autopilot stays opt-in and local.

## Decision (2026-11-23)

SWAY moved into the TurboStarter monorepo. Local-first stays the default; the account, SWAY Cloud, Sync and the web dashboard (`/dashboard/sway`) are opt-in. Update the privacy policy before shipping Cloud or Sync.
