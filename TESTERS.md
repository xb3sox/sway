# SWAY — Tester guide (v0.3)

🎯 Goal: more real dates, less effort. You stay in control.

## 1. Install (2 min)

1. Unzip `sway-0.3.0-chrome.zip`.
2. Edge/Chrome → `edge://extensions` → **Developer mode** on → **Load unpacked** → pick the unzipped folder.
3. Log in to tinder.com, then click the SWAY icon → the side panel opens.

## 2. First run (5 taps)

1. **Welcome**: choose a language.
2. **Connect**: Tinder ✓. Tap **Open my Tinder profile** once, and SWAY imports it read-only.
3. **Looking for**: pick a goal and your deal-breakers.
4. **Chat style**: **My style** learns from the messages you send.
5. **Mode**:
   - **Copilot** (recommended): SWAY prepares the messages and you approve them.
   - **Autopilot**: SWAY also swipes and sends, within your limits.
   - **Manual**: SWAY helps only when you ask.

## 3. Daily use

| Screen          | What you do                                                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Today**       | See the status and the **Pause** button. Tap a **Needs you** card to act on it. Recent activity shows what SWAY did.                                                                        |
| **Matches**     | New matches → **Write an opener** → **Send**. Open Tinder's Matches list once so SWAY can see them.                                                                                         |
| **Chats**       | Filters: All · Your turn · Waiting · Quiet · Scam?. Tap a chat to see the thread, the suggested reply, and **Send**. Send opens the chat in Tinder and sends it.                            |
| **Chat**        | ✏️ edit the reply · 🔄 get another one · 👎 "not like me" (SWAY learns from it) · **Plan a date** · **Confirm date** when they say yes · **Memory** shows what SWAY knows about them.       |
| **Plan a date** | Pick coffee, dinner or an activity, then a place and a time. SWAY writes the invitation → **Send invitation**.                                                                              |
| **Dates**       | Upcoming and past dates, marked Pending or Confirmed.                                                                                                                                       |
| **Insights**    | Real numbers from the last 7 days, the openers that got replies, and your style.                                                                                                            |
| ⚙️ **Settings** | Mode · Auto/Ask/Off for each action · swipes per day · **Pause everything** · preferences · chat style · **Use photos for openers** (off by default) · AI · language · **Delete all data**. |

The toolbar badge shows how many chats are waiting on you.

## 4. AI (pick one)

- 🆓 **Edge built-in**: open `edge://flags`, search **Prompt API**, set it to Enabled and restart. Then go to Settings → AI → **Test**.
- 🆓 **Free key**: in Settings → AI, tap **Groq** or **OpenRouter**, paste your key, then tap **Test**.
- 🏠 **Ollama**: see the README. For **Use photos for openers**, also pull an image model: `ollama pull qwen3.5:4b`.

## 5. Safety

- 🛡️ Chats SWAY flags as **Likely scam** (a phone number, a WhatsApp/Telegram push, a money request) are badged in Tinder's own list too. SWAY never sends automatic messages to those chats.
- ✉️ SWAY sends at most one message per chat every 10 minutes, and only logs a send once Tinder shows it went out.
- ⏸️ **Pause** (on Today) and **Pause everything** (in Settings) stop all swipes and messages right away.
- ⚡ Autopilot is off by default and needs a second tap to turn on. Tinder may restrict automation, so use it at your own risk.
- 🔒 Everything stays in your browser, except the calls to the AI you chose.

## 6. Report after 7 days

Send a screenshot of **Insights**, plus your answers to:

1. Did SWAY feel trustworthy? (1–5)
2. Which screen did you use most, and which one never?
3. Would you pay for it? How much?
4. The one thing to fix.
