# YOVLO: PRD

One AI dating assistant in your browser, starting with Tinder. Chrome/Edge side panel. Local-first, in English, Arabic and Spanish (drafts follow each chat's language).

**For:** Tinder users on desktop Chrome/Edge who want dates without hours of chatting.

**North star:** more confirmed dates, less effort.

## Metrics

- **North star**: confirmed dates per active tester per week.
- **Guardrails**: drafts sent as-is, "Not like me" rate, Pause and Autopilot-off rate, Tinder restriction reports.
- Baselines come from the first tester cohort; business targets are in METRICS.md.
- Events and the weekly per-tester query: [METRICS.md](METRICS.md).

## Product

Panel: Today · Chats · Dates in the bottom bar, Matches and Insights opened from Today, plus Settings (goal, me, safety, app), a 4-step first run, chat detail and plan date.

1. **Onboarding**: welcome (language, 18+), data disclosure, connect (Tinder and AI), mode (with the optional usage-stats switch). The goal, deal-breakers and chat style live in Settings; the goal is one tap plus optional words, no counts or deadlines.
2. **Modes**: Copilot (default) and Autopilot are presets of four actions: swipe (Auto or Off), chat, follow-up and ask out (each Auto, Ask or Off). Editing any action makes it Custom. Autopilot needs a second tap. One **Pause** in the header. Autopilot messages new matches, ongoing chats or both. Automatic drafting, swiping and chat rounds start only in a visible Tinder tab; auto-sends and swipes check again right before acting, so none lands in a background tab (your own Send taps still go).
3. **Drafts in your voice**: openers, replies and one follow-up for quiet chats, with three options and a per-draft flavor. Edit, regenerate, or mark "Not like me"; the last 5 rejections and the last 5 edits steer later drafts.
4. **Photos for openers** (opt-in, off by default): a match's main photo is noted once (places, activities, pets only; notes about the person are dropped). An opener waits at most 8 seconds for a note.
5. **Draft guard**: drafts that sound like AI, comment on looks, invent photos, push off-app (except the contact you chose to ask for) or use the wrong language are retried once, then dropped.
6. **Memory** (local): your style, openers that got replies, per-match interests, date ideas and red flags, and coach notes.
7. **Needs you**: Today lists up to 3 chats by next move: confirm a date, send a ready reply, ask out, reply, revive.
8. **Dates**: warm chats get an ask-out draft. The ask can be a date, your number, Snapchat or Instagram (your own handles). Plan a date writes the invitation. A yes surfaces **Confirm date**; confirmed dates count in Insights. A date whose day is missing or unreadable shows "Day not set" with **Set day**, listed last.
9. **Safety**: flags their messages for phone numbers, off-app pushes (WhatsApp, Telegram, Snapchat, Instagram), money, crypto, investment, pressure and links, in English and Arabic. Flagged chats sort first, get no auto-sends, and can be marked safe.
10. **Sending**: your Send taps go through an outbox to the Tinder tab; Autopilot sends ready drafts directly in the open chat. One send per chat per 10 minutes (by match, so two people with one name don't share it); logged once Tinder shows it (an unconfirmed Autopilot send is logged too and starts the cooldown; Autopilot never types the same text twice in a chat). The tab glows while YOVLO acts. Auto-sends must be short (≤300 characters) and pass a best-effort filter for links, contacts and prompt text; anything else stays a draft. Text that proposes or accepts a meeting or a call (English, Spanish, Arabic; best-effort word rules) needs **ask out** on Auto; otherwise it stays a draft and the chat says why. Once either side raises a meeting, every automatic message in that chat waits, whatever it says, until the meeting is more than 30 messages back or, for a date planned in YOVLO, its time has passed. Unclear cases and messages over 1,000 characters wait. The word rules are not enough alone: in the same AI call, Autopilot's draft comes with the model's own yes or no on whether the message or the recent chat touches on meeting, calling or video. Only a clear no, for that exact text and chat, may send; a yes, a missing or unreadable answer, and drafts from Copilot, the panel or an older version wait for you. An unusable answer skips that chat for an hour or until a new message, never the others. Right before typing and clicking, Autopilot checks that the page's last message is still the one the draft answers. The answer stays on the device. Off-app asks (number, Snapchat, Instagram) are always your tap. A tapped Send not confirmed within 60 seconds is never retried: if it was submitted it shows "may have sent, check Tinder" (no Try again) and holds every other Send until the message shows in the chat or you tap **I checked the chat**, otherwise "not sent" with Try again. Pause cancels a queued Send at once ("not sent"), so Resume never sends it. Each Autopilot send first shows a 10-second cancel window in the panel.
11. **Auto-swipe** (Swipe = Auto): likes cards that fit, passes deal-breakers, scam bios and your learned taste. Human-paced, daily cap 25, 50 or 100, optional free Super Likes on top fits. Visits Explore categories when the stack runs out. Stops when Tinder's like limit hits and resumes after. Taste learns from the profile text of your own swipes (never photos, never auto-swipes) plus interests from long chats and confirmed dates, causes no pass before 30 of your swipes, and Settings shows your top traits so you can forget them.
12. **Insights**: last 7 days of the activity log (swiped, sent, dates confirmed), plus openers answered, what works and your style from stored chats. No estimates. Today shows a Boost timing tip.
13. **Sites**: a switcher in the header picks the site the panel shows; **All sites** (the default) lets Today and Insights cover every site. Each chat is stored with its site, so matches and chats stay apart. Tinder is granted at install; any later site is an optional host permission, asked only when you turn it on in Settings → Sites (and given back when you turn it off), never at install. Adding a site is one Platform module (`lib/platforms/`).
14. **Your data**: Settings shows what YOVLO stores (counts only, never names, text or key values); where the synced part is right now, and never "this browser only" while a cloud copy may exist. **Delete all data** wipes this device and deletes your cloud copy. Signed in, another account's copy is never touched, only mentioned; signed out, the copy of every account that synced here waits until that account signs in. A deletion that fails (here or when Sync is turned off) says so and is kept as the account id and a time: YOVLO tries again while open, only while that account is signed in, until it worked or that account turns Sync on again.

## Not doing

Judging people on looks, body or ethnicity; pushing chats off-app unasked (sharing your own number or handle is only drafted when you choose that ask); claiming automation is safe. Tinder may restrict automation, and YOVLO says so.

## How it works

- **Sync**: the content script reads Tinder's list and open threads into `chrome.storage`. Triage and scam flags are deterministic and local.
- **AI**: Auto tries only what you set up, in your saved order. Default order: hosted keys (OpenAI, Anthropic, Gemini, Groq, OpenRouter and others), Ollama, Chrome's built-in model, YOVLO Cloud. Arabic moves built-in to the end. No AI, no draft: the reply box, Plan a date and (after a failed draft) Today say what to do next instead (`lib/ai-need.ts`): connect an AI, turn on YOVLO Cloud (the switch with its consent text, never on by itself), or that the plan ended. A draft YOVLO Cloud fails to write is not counted; automatic drafting then waits before asking Cloud again (1 to 15 minutes, until a draft works or you press Write), while your other AIs carry on.
- **Data**: `chrome.storage`; AI keys sit in a separate IndexedDB store the Tinder tab can't read. What leaves the device: draft prompts (the match's name, recent chat text, profile notes and any planned place), sent only to the AI you set up; with "Use photos for openers" on, a match's main photo, to that same AI; the kill-switch check (no user data); sign-in and plan checks if you use an account; and, only if you opt in, Sync and usage stats. YOVLO Cloud (YOVLO's API and its AI provider) is used only for YOVLO Plus users who turn on "Use YOVLO Cloud for drafts" in Settings (off by default, per account; turning it off stops Cloud calls at once). Sync is a separate opt-in: goal, dates and activity counts, never names, chats or places, to `yovlo_snapshot`; the account id goes along as a request header, so the server can refuse another account. It belongs to the account that turned it on. Turning it off deletes the copy (retried until it worked, see 14). The ids of accounts that may still have a copy stay on the device, also after Delete all data; they are never sent with Sync or usage stats.
- **Account** (optional): TurboStarter auth + billing. `YOVLO_CLOUD_AI` is a YOVLO Plus feature (internal plan id `premium`) checked on the server (`/api/yovlo`). Free trial: 7 days monthly, 14 yearly (`PREMIUM_TRIAL_DAYS`); refunds per `/legal/refund-policy`. Dashboard at `/dashboard`.
- **Kill switches**: flags `yovlo-automation` and `yovlo-photo-openers`, served by the public `GET /api/yovlo/flags` (no auth, no cookies, no user data; set by the API env `YOVLO_AUTOMATION` / `YOVLO_PHOTO_OPENERS` = `on` | `off`, default `on`, cached up to 60s; flipping one is an env change plus a web redeploy via `CI / Publish / Web`) and fetched by the background every minute (alarm) even with the panel closed and without the usage-stats opt-in; the Tinder tab stops on its next tick. A failed fetch keeps the last stored values; a fresh install starts with both on.
- **Analytics**: opt-in, off by default: counts, yes/no and fixed labels only, via `@workspace/analytics-extension` (events: METRICS.md). The same switch covers crash reports (`@workspace/monitoring-extension`).

## History

- **2026-11-22:** local-first extension only, no backend, for 30 to 50 testers. Superseded the next day.
- **2026-11-23:** moved into the TurboStarter monorepo. Local-first stays the default; the account, YOVLO Cloud, Sync and the web dashboard are opt-in.

Later decisions: `DECISIONS.md`.
