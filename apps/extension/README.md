# YOVLO

AI dating copilot for Tinder, as a Chrome/Edge side panel. Arabic and English. Everything stays in your browser. Product: [PRD.md](./PRD.md). Tester guide: [TESTERS.md](./TESTERS.md).

## Run

From the repo root (this is the `extension` app of the monorepo):

```bash
pnpm install
pnpm --filter extension dev                   # dev build with reload; load apps/extension/build/chrome-mv3-dev unpacked
pnpm --filter extension build:chrome:unpacked # production build (Chrome) in build/chrome-mv3
pnpm with-env pnpm --filter extension build:chrome  # tester zip: build/yovlo-<version>-chrome.zip
pnpm with-env pnpm --filter extension build:edge    # tester zip: build/yovlo-<version>-edge.zip
pnpm --filter extension typecheck  # tsc
pnpm --filter extension test       # unit tests
```

Tester zips need `VITE_PRODUCT_NAME=YOVLO`, `VITE_SITE_URL` (the YOVLO site) and `VITE_POSTHOG_KEY` in the root `.env` (or `apps/extension/.env.local`); the build stops with "Invalid environment variables" without them.

Click the toolbar icon to open the side panel and follow the 5-step first run.

## AI setup (Settings → AI)

"Auto" tries built-in, then Ollama, then OpenAI-compatible, and uses the first that answers. **Test AI** confirms it works.

- **Edge/Chrome built-in AI**: on-device. Edge 158+: `edge://flags` → **Prompt API** → Enabled → restart; `edge://on-device-internals` must show performance class Medium+. The first **Test** downloads the model. Chrome uses Gemini Nano.
- **Ollama**: `OLLAMA_ORIGINS=chrome-extension://* ollama serve`, then `ollama pull qwen2.5:7b`. In Docker, publish `127.0.0.1:11434:11434` and set `OLLAMA_ORIGINS: "chrome-extension://*"`.
- **OpenAI-compatible**: paste a key; the endpoint permission is requested on **Test**. For a free key tap **Groq** or **OpenRouter** in Settings → AI; it fills the URL and model and opens the key page.

With no working AI, YOVLO drafts nothing. It never stores canned text.

**Use photos for openers** (Settings → Chat style, off by default) sends a new match's main photo to your AI once, to note what it shows (a place, an activity, a pet). The note feeds the opener only; a note about the person is dropped, so many openers have none. YOVLO notes the 5 newest matches' photos while you are on Matches, and an opener waits at most 8 seconds for a note. It needs an image-capable model, such as the Ollama model `qwen3.5:4b`.

## Privacy

Data lives in `chrome.storage` only. Nothing leaves the device except calls to the AI you chose. Settings → **Delete all data** wipes it.

## Layout

```
src/entrypoints/  background (AI proxy, badge) · content (Tinder sync, send, auto-swipe) · sidepanel (shell)
src/lib/          storage · ai · analyze (triage, scam flags) · auto-draft (drafts, outbox) · journey · learn · engine (swipe) · tinder, tinder-sync
src/components/   screens · panel (kit, shared) · ui (shadcn)
```

What YOVLO may do alone is one setting, `actions` (`swipe`, `chat`, `followUp`, `askOut`, each auto, ask or off). Manual, Copilot and Autopilot are presets of it. Panel numbers come from stored chats and the activity log.
