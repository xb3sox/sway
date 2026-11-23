# SWAY

AI dating copilot. This repo is a [TurboStarter](https://www.turbostarter.dev/docs/web) monorepo with SWAY on top.

| Path             | What                                                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/extension` | **SWAY**, the Chrome/Edge side panel for Tinder. Local-first, no account. See [its README](./apps/extension/README.md), [PRD](./apps/extension/PRD.md) and [tester guide](./apps/extension/TESTERS.md). |
| `apps/web`       | Next.js site: SWAY landing page, auth, billing, dashboard (TurboStarter).                                                                                                                               |
| `apps/mobile`    | Expo app (TurboStarter).                                                                                                                                                                                |
| `packages/*`     | Shared TurboStarter packages: `api`, `auth`, `billing`, `db`, `i18n` (EN, AR, ES), `ui`, `email`, `analytics`, `monitoring`, `flags`, `cms`, `storage`, `shared`.                                       |

The extension doesn't use the packages yet. Login, billing and sync get wired in one at a time, when needed.

## Commands

```bash
pnpm install
pnpm --filter extension dev   # SWAY extension
pnpm dev                      # all apps (web needs .env and services, see TurboStarter docs)
pnpm lint                     # oxlint with type checks, whole repo
pnpm test                     # unit tests, whole repo
pnpm format:fix               # oxfmt
```

Copy `.env.example` to `.env` before running the web or mobile app. `pnpm services:setup` starts Postgres and the rest in Docker.

## Updating from TurboStarter

`upstream` points at `turbostarter/core`. Follow their [update guide](https://www.turbostarter.dev/docs/web/installation/update):

```bash
git pull upstream main   # choose merge, not rebase
pnpm i
pnpm lint && pnpm test
```

Expect conflicts only where SWAY changed TurboStarter files: the marketing pages, i18n (`ar`), the web layout (Arabic font, RTL), `AGENTS.md`, auth branding and the CORS fix in `packages/api/src/index.ts`. `apps/extension` is SWAY's own; if upstream changes its demo extension, keep ours: `git checkout --ours -- apps/extension` for shared files, and `git rm` the demo files that come back.

The old server-based SWAY (dashboard, API routes, DB tables) is kept in the `archive/turbostarter-2026-11` branch.
