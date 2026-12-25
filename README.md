# YOVLO

**Sort your chats, reply in your voice, plan real dates.**

YOVLO is an AI dating assistant in a Chrome or Edge side panel, next to Tinder on the web.

- **Sorts your chats:** who needs a reply, who went quiet, who looks like a scam.
- **Drafts in your voice:** openers, replies, follow-ups and date invitations in English, Arabic or Spanish.
- **Plans the date** when a chat is ready for it.
- **Leaves you in control:** Copilot (the default) prepares and you send. Autopilot is opt-in, acts within the limits you set, and one Pause stops everything.
- **Local-first:** names, chats and places are stored in your browser, and no account is needed. Drafting sends the match's name, the chat, profile notes and any planned place to the AI you choose: one on your device (built-in browser AI, Ollama, LM Studio), your own API key, or, once you turn it on, YOVLO Cloud AI (20 free drafts per account, or YOVLO Plus).

YOVLO is not affiliated with or endorsed by Tinder or Match Group. Tinder may restrict automation.

![The YOVLO panel with a sample chat and a draft that is not sent](./apps/extension/store-assets/en/screenshot-1-1280x800.png)

## Platforms

| Platform                        | Status                                                                                        |
| ------------------------------- | --------------------------------------------------------------------------------------------- |
| Chrome and Edge extension       | Tester beta, Tinder only. Not in the stores yet ([tester guide](./apps/extension/TESTERS.md)) |
| Website, accounts and cloud API | Live                                                                                          |
| Other dating sites              | Planned ([research](./docs/specs/platforms.md))                                               |
| Mobile app                      | Not part of YOVLO: `apps/mobile` is still the starter template                                |

## Quick start

Needs Node 24 or newer and the pnpm version in `package.json`. Run everything from the repo root.

```bash
pnpm install
cp .env.example .env
```

**Extension**

```bash
cp apps/extension/.env.example apps/extension/.env.local
pnpm with-env pnpm --filter extension dev
```

Then open `chrome://extensions` or `edge://extensions`, turn on Developer mode, and load `apps/extension/build/chrome-mv3-dev` unpacked. AI setup and store builds: [extension README](./apps/extension/README.md).

**Website and API** (needs Docker for the local services)

```bash
cp apps/web/.env.example apps/web/.env.local
pnpm services:setup
pnpm with-env pnpm --filter web dev
```

YOVLO Cloud AI also needs `OPENAI_API_KEY`.

## Commands

| Task                   | Command                                          |
| ---------------------- | ------------------------------------------------ |
| Format, lint, types    | `pnpm format`, `pnpm lint`, `pnpm typecheck`     |
| Unit tests             | `pnpm test`                                      |
| Fix format and lint    | `pnpm format:fix`, `pnpm lint:fix`               |
| Apply local migrations | `pnpm with-env pnpm -F @workspace/db db:migrate` |

## Documentation

| Topic                                   | Where                                                                                              |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Product: why, spec, metrics             | [PRODUCT.md](./PRODUCT.md), [PRD](./apps/extension/PRD.md), [metrics](./apps/extension/METRICS.md) |
| Contributing, architecture, conventions | [AGENTS.md](./AGENTS.md)                                                                           |
| Design and quality limits               | [DESIGN.md](./DESIGN.md), [CONSTRAINTS.md](./CONSTRAINTS.md)                                       |
| Decisions                               | [DECISIONS.md](./DECISIONS.md)                                                                     |
| Release, rollback, incidents            | [Runbook](./docs/runbook.md), [support](./docs/support.md)                                         |
| Privacy                                 | [DPIA](./docs/dpia.md), [sub-processors](./docs/subprocessors.md)                                  |
| Store listings, brand, press            | [STORE.md](./apps/extension/STORE.md), [brand](./docs/BRAND.md), [press kit](./marketing/PRESS.md) |

Built on [TurboStarter](https://www.turbostarter.dev/docs/web).
