# YOVLO

AI dating assistant for Tinder, as a Chrome/Edge side panel, in English, Arabic and Spanish. Product: [PRD.md](./PRD.md). Tester guide: [TESTERS.md](./TESTERS.md).

## Run

From the repo root (this is the `extension` app of the monorepo):

```bash
pnpm install
cp .env.example .env
cp apps/extension/.env.example apps/extension/.env.local

pnpm with-env pnpm --filter extension dev                   # reloads; build/chrome-mv3-dev
pnpm with-env pnpm --filter extension build:chrome:unpacked # production build; build/chrome-mv3
pnpm with-env pnpm --filter extension build:chrome          # zip; build/yovlo-<version>-chrome.zip
pnpm with-env pnpm --filter extension build:edge            # zip; build/yovlo-<version>-edge.zip
pnpm with-env pnpm --filter extension build:beta            # tester zips with a fixed ID; build/yovlo-<version>-{chrome,edge}-beta.zip
pnpm --filter extension test                                # unit tests
```

Load the unpacked folder from `apps/extension/build/`. Testers get the `-beta` zips, stores the others ([runbook](../../docs/runbook.md#tell-the-live-server-which-extension-ids-to-trust)). For either, set `PRODUCT_NAME=YOVLO` and `URL` (the YOVLO site) in the root `.env`, and `VITE_POSTHOG_KEY` in `apps/extension/.env.local`. "Invalid environment variables" means one is missing. Type checks run for the whole repo: `pnpm typecheck`.

Click the toolbar icon to open the side panel and follow the 4-step first run.

## AI setup (Settings → AI)

"Auto" tries only what you set up, in your saved order. By default: hosted keys, Ollama, the built-in model, then YOVLO Cloud. **Test AI** confirms it works.

- **Edge/Chrome built-in AI**: on-device. Edge 158+: `edge://flags` → **Prompt API** → Enabled → restart; `edge://on-device-internals` must show performance class Medium+. The first **Test** downloads the model. Chrome uses Gemini Nano.
- **Ollama**: `OLLAMA_ORIGINS=chrome-extension://* ollama serve`, then `ollama pull qwen2.5:7b`. In Docker, publish `127.0.0.1:11434:11434` and set `OLLAMA_ORIGINS: "chrome-extension://*"`.
- **OpenAI-compatible**: paste a key; the endpoint permission is requested on **Test**. For a free key tap **Groq** or **OpenRouter** in Settings → AI; it fills the URL and model and opens the key page.

With no working AI, YOVLO drafts nothing. It never stores canned text.

**Use photos for openers** (Settings → Chat style, off by default) sends a new match's main photo to your AI once, to note what it shows (a place, an activity, a pet). The note feeds the opener only; a note about the person is dropped, so many openers have none. YOVLO notes the 5 newest matches' photos while you are on Matches, and an opener waits at most 8 seconds for a note. It needs an image-capable model, such as the Ollama model `qwen3.5:4b`.

## Privacy

Chats, drafts and settings live in `chrome.storage`; AI keys sit in a separate IndexedDB store the Tinder tab can't read. Settings → **Delete all data** wipes both, and your cloud copy if you are signed in.

What leaves the device: prompts (and match photos, if you turn on photo openers) to the AI you chose, a public safety-switch check with no user data, sign-in if you use an account, and, only if you turn them on, Sync and usage stats. Details: [PRD, How it works](./PRD.md#how-it-works).

## Layout

```
src/app/                       background (AI proxy, flags, badge) · content (Tinder sync, send, auto-swipe) · sidepanel · options
src/modules/yovlo/lib/         storage · ai · analyze (triage, scam flags) · auto-draft · outbox · engine (swipe) · platforms (one module per site)
src/modules/yovlo/components/  screens · panel
```

What YOVLO may do alone is one setting, `actions`: `swipe` (auto or off) and `chat`, `followUp`, `askOut` (auto, ask or off). Copilot and Autopilot are presets of it; any other mix is Custom. Panel numbers come from stored chats and the activity log.
