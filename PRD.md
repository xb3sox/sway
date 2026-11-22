# SWAY — PRD

One AI companion in your browser. Chrome/Edge extension. Fully local. Clean and simple.

## Your pains → what SWAY does

1. **"I manage conversations manually"** → SWAY triages every thread — needs reply / waiting on them / going stale / dead — drafts the reply in your voice (above tinder's chat box and in the panel), and shows the one next action. You review, tap copy, send.
2. **"I check every match and profile to understand the person"** → SWAY builds an AI profile per match on demand: who they are, interests, vibe, date ideas, red flags — from the actual conversation.
3. **"I have dead chats that could be dates"** → SWAY finds stale threads with date potential and drafts a revival opener.
4. **"Fake accounts and number spam"** → SWAY flags profiles with phone numbers and scam patterns (snap/insta/telegram push, crypto talk) and flags inbound spam messages, so they never waste your time.

## How it works

- **Sync**: open tinder.com — SWAY reads what's visible (threads, profiles) into local storage.
- **Triage**: every thread is classified locally; the Inbox shows the one next action per thread.
- **AI**: Chrome/Edge built-in AI → Ollama → OpenAI-compatible key. No canned fallback — no AI, no draft. Voice and boundaries shape every draft.
- **Goal**: one goal (e.g. 2 dates by a deadline); log dates with +1 to track progress.
- **Auto-swipe**: hidden, off by default, paced and capped, respects your boundaries.
- **You always send** — drafts are copied to the clipboard; auto-send stays off unless you opt in, and never fires in a flagged thread, while you're typing, or with a draft made stale by new messages.
- **Master pause** in the panel header stops all automation.

## Data & privacy

`chrome.storage` only. Nothing leaves the device except AI calls to the providers you configured.
