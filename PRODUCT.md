# Product

YOVLO: an AI dating assistant in a Chrome/Edge side panel, starting with Tinder. Full spec: [apps/extension/PRD.md](apps/extension/PRD.md).

- **Who it is for:** Tinder users on desktop Chrome/Edge who want dates without hours of chatting.
- **Problem:** getting from match to date takes many messages, follow-ups and swipes; most chats die quietly.
- **Why now:** capable AI is cheap or local (hosted keys, Ollama, Chrome's built-in model), and a side panel can work next to Tinder without a new app.
- **What it does (3 bullets):**
  - Drafts openers, replies, follow-ups and ask-outs in the user's own voice and language (English, Arabic, Spanish).
  - Lists the chats that need the user now and flags scams; Copilot (asks) or Autopilot (acts within the user's per-action settings).
  - Auto-swipes by the user's deal-breakers and learned taste, human-paced with a daily cap.
- **What it will not do:** judge people on looks, body or ethnicity; push chats off-app unasked; sync names, chats or places (draft prompts, which include them, go only to the AI the user chose); claim automation is safe (Tinder may restrict it).
- **How we know it works (one metric):** confirmed dates per active tester per week.
- **Business model:** free and local-first; YOVLO Plus (account + billing) adds YOVLO Cloud drafts; every account can try 20 of them free.
