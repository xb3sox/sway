# SWAY — Dating, with better direction.

AI dating companion as a Chrome/Edge extension. Fully local. See [PRD.md](./PRD.md).

```bash
pnpm install
pnpm dev      # dev build with reload — load .output/chrome-mv3 as an unpacked extension
pnpm build    # production build
pnpm test     # unit tests (triage, safety flags, merge, memory, next move, swipe)
pnpm compile  # typecheck
```

Click the toolbar icon to open the side panel, then open a chat on tinder.com — SWAY syncs it.

## AI setup (Settings → AI provider)

"Auto" tries each in order and uses the first that answers. **Test AI** confirms it works.

- **Edge/Chrome built-in AI** — on-device. Edge 158+: `edge://flags` → search **Prompt API** → Enabled → restart; `edge://on-device-internals` must show performance class Medium+. First **Test** downloads the model (Aion Instruct). Chrome: Gemini Nano.
- **Ollama** — allow extension origins, then pull a model:
  `OLLAMA_ORIGINS=chrome-extension://* ollama serve` and `ollama pull qwen2.5:7b`
- **OpenAI-compatible** — paste a key; the endpoint permission is requested on **Test**. Free keys: tap **Groq** (`openai/gpt-oss-120b`) or **OpenRouter** (`…:free` models) in Me → AI — it fills the URL/model and opens the key page.
- **Ollama in Docker** — publish the port to localhost and allow the extension origin, e.g. in compose: `ports: ["127.0.0.1:11434:11434"]` and `OLLAMA_ORIGINS: "chrome-extension://*"`.

With no working provider SWAY drafts nothing (it never stores canned text).

## Layout

```
src/entrypoints/  background (AI proxy) · content (sync, auto-draft, auto-send, auto-swipe, HUD) · sidepanel
src/lib/          storage · analyze (triage + safety flags) · learn (memory, next move, dates) · ai · tinder (DOM adapter) · tinder-sync · auto-draft · engine (swipe)
src/components/   panel (onboarding, inbox, autopilot, me) · hud · ui (shadcn)
```
