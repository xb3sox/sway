# SWAY — Dating, with better direction.

AI dating companion as a Chrome/Edge extension. Fully local. See [PRD.md](./PRD.md).

```bash
pnpm install
pnpm dev      # dev build with reload — load .output/chrome-mv3 as an unpacked extension
pnpm build    # production build
pnpm test     # unit tests (triage, safety flags, merge, memory, next move, swipe)
pnpm compile  # typecheck
```

Click the toolbar icon to open the side panel and follow the 5-step first run. SWAY mirrors Tinder's match/chat list and syncs each chat you open. Tester walkthrough: [TESTERS.md](./TESTERS.md).

## AI setup (Settings → AI)

"Auto" tries each in order and uses the first that answers. **Test AI** confirms it works.

- **Edge/Chrome built-in AI** — on-device. Edge 158+: `edge://flags` → search **Prompt API** → Enabled → restart; `edge://on-device-internals` must show performance class Medium+. First **Test** downloads the model (Aion Instruct). Chrome: Gemini Nano.
- **Ollama** — allow extension origins, then pull a model:
  `OLLAMA_ORIGINS=chrome-extension://* ollama serve` and `ollama pull qwen2.5:7b`
- **OpenAI-compatible** — paste a key; the endpoint permission is requested on **Test**. Free keys: tap **Groq** (`openai/gpt-oss-120b`) or **OpenRouter** (`…:free` models) in Settings → AI — it fills the URL/model and opens the key page.
- **Ollama in Docker** — publish the port to localhost and allow the extension origin, e.g. in compose: `ports: ["127.0.0.1:11434:11434"]` and `OLLAMA_ORIGINS: "chrome-extension://*"`.

With no working provider SWAY drafts nothing (it never stores canned text).

**Use photos for openers** (Settings → Chat style, off by default) sends a new match's main photo to your AI once, to note what it shows (a place, an activity, a pet). That note is used for the opener only, never to judge looks: a note about the person (a selfie, a portrait) is thrown away, so most openers come without one. SWAY notes the 5 newest matches' photos in the background while you're on Matches, and an opener never waits more than 8 seconds for a note. It needs an AI that can see images: an Ollama vision model such as `qwen3.5:4b`, or a vision-capable OpenAI-compatible model.

## Layout

```
src/entrypoints/  background (AI proxy, toolbar badge) · content (list + thread sync, drafting, send, auto-swipe) · sidepanel (shell + nav)
src/lib/          storage (settings, actions, activity log) · journey (matches/chats/dates/insights views) · analyze (triage + scam flags)
                  learn (memory, next moves, dates) · ai · tinder (DOM adapter) · tinder-sync · auto-draft · engine (swipe)
src/components/   screens (first run, today, matches, chats, chat, plan date, dates, insights, settings) · panel (kit, prefs, shared) · ui (shadcn)
```

What SWAY may do on its own is one setting, `actions`: `swipe`, `chat`, `followUp` and `askOut`, each set to auto, ask or off. The modes Autopilot, Copilot and Manual are presets of these actions. Everything the panel shows is derived from stored chats plus the activity log; there are no counters to drift.
