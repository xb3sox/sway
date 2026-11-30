# YOVLO

AI dating copilot. This repo is a [TurboStarter](https://www.turbostarter.dev/docs/web) monorepo with YOVLO on top.

| Path             | What                                                                                                                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/extension` | **YOVLO**, the Chrome/Edge side panel for Tinder. Local-first; an account is optional. See [its README](./apps/extension/README.md), [PRD](./apps/extension/PRD.md) and [tester guide](./apps/extension/TESTERS.md). |
| `apps/web`       | Next.js site: YOVLO landing page, auth, billing and the YOVLO dashboard page.                                                                                                                                        |
| `apps/mobile`    | Expo app (TurboStarter).                                                                                                                                                                                             |
| `packages/*`     | Shared TurboStarter packages: `api` (incl. the `sway` module), `auth`, `billing`, `db`, `i18n` (EN, AR, ES), `ui`, `email`, `analytics`, `monitoring`, `flags`, `cms`, `storage`, `shared`.                          |

The extension uses the shared packages: i18n, UI, flags, analytics, monitoring, auth (sign-in), billing (YOVLO Cloud AI on Premium) and the API (Cloud AI drafts, opt-in sync).

## Commands

```bash
pnpm install
pnpm --filter extension dev   # YOVLO extension
pnpm dev                      # all apps (web needs .env and services, see TurboStarter docs)
pnpm lint                     # oxlint with type checks, whole repo
pnpm with-env pnpm test       # unit tests, whole repo
pnpm format:fix               # oxfmt
pnpm with-env pnpm -F @workspace/db db:migrate   # adds the sway_snapshot table
```

Copy `.env.example` to `.env` before running the web or mobile app. `pnpm services:setup` starts Postgres and the rest in Docker. YOVLO Cloud AI needs `OPENAI_API_KEY`.

## Updating from TurboStarter

Add `turbostarter/core` as `upstream` and follow their [update guide](https://www.turbostarter.dev/docs/web/installation/update):

```bash
git pull upstream main   # choose merge, not rebase
pnpm i
pnpm lint && pnpm with-env pnpm test
```

Expect conflicts where YOVLO changed TurboStarter files: marketing pages, i18n (`ar`, `extension` namespace), the web layout (Arabic font, RTL), `AGENTS.md`, auth branding, the CORS fix in `packages/api/src/index.ts`, and `apps/extension` (YOVLO replaced the demo extension; keep ours).
