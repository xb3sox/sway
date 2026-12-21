# YOVLO

**Sort your chats, reply in your voice, plan real dates.**

YOVLO is an AI dating assistant that sits in a Chrome or Edge side panel next to Tinder on the web. It shows who needs a reply and who went quiet, drafts openers, replies and date invitations in your voice (English, Arabic or Spanish), and helps you plan the date when a chat is ready. Copilot prepares and you send; Autopilot acts within the limits you set per action, and one Pause stops everything.

Local-first: names, chats and places stay in your browser. No account needed. Bring your own AI (built-in browser AI, Ollama or LM Studio on your computer, or your own API key), or use YOVLO Cloud AI on Premium.

YOVLO is not affiliated with or endorsed by Tinder or Match Group. Tinder may restrict automation; Autopilot is off by default.

## Install

- **Chrome Web Store / Edge Add-ons:** listings not live yet. Store copy and assets: [`apps/extension/STORE.md`](./apps/extension/STORE.md).
- **Testers:** load the tester zip unpacked, as in the [tester guide](./apps/extension/TESTERS.md#1-install).
- **From source:** `pnpm install && pnpm --filter extension dev`, then load `apps/extension/build/chrome-mv3-dev` unpacked ([extension README](./apps/extension/README.md)).

## Screenshots

| Chats                                                                  | Chat                                                                         |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![Chats list](./apps/extension/store-assets/screenshot-1-1280x800.png) | ![Chat with drafts](./apps/extension/store-assets/screenshot-2-1280x800.png) |
| **Today**                                                              | **Arabic**                                                                   |
| ![Today](./apps/extension/store-assets/screenshot-3-1280x800.png)      | ![Arabic panel](./apps/extension/store-assets/screenshot-4-1280x800.png)     |

Launch film (19.6 s): [`media/launch-film/renders/yovlo-launch.mp4`](./media/launch-film/renders/yovlo-launch.mp4). Press kit: [`marketing/PRESS.md`](./marketing/PRESS.md).

## Repo

| Path             | What                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/extension` | **YOVLO**, the Chrome/Edge side panel. See [its README](./apps/extension/README.md), [PRD](./apps/extension/PRD.md) and [product summary](./PRODUCT.md).                        |
| `apps/web`       | Next.js site: landing page, safety page, auth, billing and the YOVLO dashboard.                                                                                                 |
| `apps/mobile`    | Expo app; not part of YOVLO yet.                                                                                                                                                |
| `packages/*`     | Shared packages: `api` (incl. the `yovlo` module), `auth`, `billing`, `db`, `i18n` (EN, AR, ES), `ui`, `email`, `analytics`, `monitoring`, `flags`, `cms`, `storage`, `shared`. |

## Commands

```bash
pnpm install
pnpm --filter extension dev   # YOVLO extension
pnpm dev                      # all apps (web needs .env and services)
pnpm lint                     # oxlint with type checks, whole repo
pnpm with-env pnpm test       # unit tests, whole repo
pnpm format:fix               # oxfmt
pnpm with-env pnpm -F @workspace/db db:migrate
```

Copy `.env.example` to `.env` before running the web or mobile app. `pnpm services:setup` starts Postgres and the rest in Docker. YOVLO Cloud AI needs `OPENAI_API_KEY`. Contributor and agent rules: [`AGENTS.md`](./AGENTS.md).

## Credits

Built on [TurboStarter](https://www.turbostarter.dev/docs/web) ([update guide](https://www.turbostarter.dev/docs/web/installation/update)).
