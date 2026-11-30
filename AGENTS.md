# AGENTS.md

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root — prefer `apps/web/node_modules/next/dist/docs/` or the workspace hoist) before writing any Next.js code. Heed deprecation notices.

This block is written for Next.js 16.4. Verify patterns against bundled docs when upgrading.

<!-- END:nextjs-agent-rules -->

Guide for AI agents working on the Turbostarter monorepo.

## Agent rules

**DO:**

- Read existing files before editing; understand imports and structure first
- Keep diffs minimal and scoped to the request
- Use `pnpm --filter <pkg>` for package-specific commands
- Use `pnpm with-env` for commands needing environment variables
- Add dependencies via `pnpm add -F <pkg>` in the appropriate package
- Follow existing code style, naming, and file layout
- Use explicit types; prefer `interface` over `type` for objects
- Use Zod for validation
- Check `packages/*` for shared helpers before duplicating logic
- Import from package entry points (`@workspace/ui-web`, not deep paths)

**DON'T:**

- Commit, push, or modify git state unless explicitly asked
- Run destructive commands (`reset --hard`, force-push) without permission
- Invent ad-hoc scripts; use repo commands from the table below
- Reformat unrelated code or make drive-by changes
- Delete or rewrite unrelated code
- Use `any` or unsafe type casts
- Use enums (prefer maps/objects)
- Use classes (prefer functions)

## Done when

A task is finished only when all of these pass and their output is shown, not summarised:

- `pnpm format`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- UI changes: opened in a real browser (or device for mobile), with a screenshot and a clean console

These are the same checks as CI (`.github/workflows/tests.yml`). Lefthook `pre-push` runs them locally; on a clean tree it then posts a green `local-ci` status on the pushed commit (`tooling/scripts/src/signoff.mjs`). GitHub Actions also runs `📝 Checks` on every PR, with a throwaway Postgres for the database-backed tests (they skip locally without `TEST_DATABASE_URL`), so wait for it to pass too. Deploy the web app only through `CI / Publish / Web`, which applies migrations first. Never post statuses by hand; to re-run, push an empty commit (`git commit --allow-empty -m "ci: re-run local-ci"`). If one fails, report the failing output.

## Agent workflow

- Plan: GitHub Project "YOVLO" (users/xb3sox/projects/15). Epics are parent issues (label `epic`), tasks are their sub-issues with Priority (P0 → P2), Size and Milestone (🧪 Tester beta → 🏪 Store launch → 💎 Premium → 🌍 More platforms). Label `human` = only the owner can do it; agents skip it.
- Work comes from GitHub issues labeled `agent` (template: `.github/ISSUE_TEMPLATE/agent_task.yml`); run `/next-issue` (`.claude/skills/next-issue/`) to pick and ship one, `/run-roadmap` to keep several going.
- One task per branch, in its own git worktree when agents run in parallel.
- Never push to `main`; lefthook `pre-push` refuses, and `guard` CI turns red if a commit reaches `main` without a merged PR.
- Merge rule (owner's standing authorization, 2026-11-29): agents merge their own PR, only with `node tooling/scripts/src/merge-pr.mjs <pr>`, after Codex approves the exact head commit and the agent posts `codex-review: approve <head sha>` on the PR. The script checks `.gate-checks` (`local-ci`) on that commit, that the branch contains main, and that main did not move. A PR touching gate policy files (the list in `merge-pr.mjs`: workflows, hooks, the guard, the gate, root `package.json`/`turbo.json`, `.claude/`, this file, `CONSTRAINTS.md`) is merged by the owner. `tooling/scripts/src/agent-guard.mjs` blocks direct `gh pr merge`, `--policy-ok`, force pushes and hook bypasses for Claude Code.
- Review comes from an agent that did not write the code, preferably a different vendor: Claude-authored → `codex review --base origin/main`, and the reverse.

## Product rules (SWAY / YOVLO)

- MUST keep names, chats and places on the device; cloud sync sends only `toSnapshot` (`apps/extension/src/modules/sway/lib/storage.ts`), guarded by `storage.test.ts`.
- MUST gate every automatic Tinder action on the user's `actions` setting (auto / ask / off).
- MUST NOT send AI keys to the Tinder tab (`lib/secrets.ts`).
- Product spec: `apps/extension/PRD.md`.

## Where to look first

| Task              | Start here                                                           |
| ----------------- | -------------------------------------------------------------------- |
| Auth logic        | `packages/auth/` → then app-specific usage                           |
| API endpoints     | `packages/api/src/modules/`                                          |
| Database schema   | `packages/db/src/schema/`                                            |
| UI components     | `packages/ui/web/` or `packages/ui/mobile/`                          |
| Billing           | `packages/billing/{shared,web,mobile}/`                              |
| Feature flags     | `packages/flags/` → `flags-web` / `flags-mobile` / `flags-extension` |
| Translations      | `packages/i18n/src/translations/`                                    |
| Email templates   | `packages/email/src/templates/`                                      |
| Web pages         | `apps/web/src/app/[locale]/`                                         |
| Mobile screens    | `apps/mobile/src/app/`                                               |
| Extension entries | `apps/extension/src/app/`                                            |

## Project structure

```
apps/
  web/         Next.js App Router (src/app/[locale]/{(marketing),auth,dashboard,admin})
  mobile/      Expo Router (src/app/{(setup),dashboard}, src/modules/)
  extension/   SWAY: WXT + React side panel for Tinder (src/app/{background,content,options,sidepanel}, src/modules/sway/)

packages/
  api/         @workspace/api       Hono modules (admin,ai,auth,billing,organization,storage,sway)
  auth/        @workspace/auth      Better Auth server + clients (src/client/{web,mobile}.ts)
  billing/     @workspace/billing   Shared + web (Stripe,LemonSqueezy,Polar) + mobile (RevenueCat,Superwall)
  flags/       @workspace/flags     OpenFeature helpers + flags-web / flags-mobile / flags-extension
  cms/         @workspace/cms       MDX content (blog, legal)
  db/          @workspace/db        Drizzle schema, migrations, scripts
  email/       @workspace/email     React Email templates + providers
  i18n/        @workspace/i18n      Translations + server/client utils
  shared/      @workspace/shared    Constants, schema, logger, hooks, utils
  storage/     @workspace/storage   S3 storage providers
  analytics/   @workspace/analytics[-web|-mobile|-extension]
  monitoring/  @workspace/monitoring[-web|-mobile|-extension]
  ui/          @workspace/ui[-web|-mobile]

tooling/       oxfmt, oxlint, typescript, vitest, github, scripts
```

## Commands

| Task               | Command                                                    |
| ------------------ | ---------------------------------------------------------- |
| Install deps       | `pnpm install`                                             |
| Dev (all/specific) | `pnpm dev` / `pnpm --filter <app> dev`                     |
| Build              | `pnpm build` / `pnpm --filter <app> build`                 |
| Mobile run         | `pnpm --filter mobile ios` / `android`                     |
| Extension build    | `pnpm --filter extension build:chrome` / `build:firefox`   |
| Lint/Format        | `pnpm lint` / `pnpm format`                                |
| Fix lint/format    | `pnpm lint:fix` / `pnpm format:fix`                        |
| Test               | `pnpm test`                                                |
| Clean              | `pnpm clean`                                               |
| Services           | `pnpm services:setup` / `services:start` / `services:stop` |
| DB migrate         | `pnpm with-env pnpm -F @workspace/db db:migrate`           |
| DB generate        | `pnpm with-env pnpm -F @workspace/db db:generate`          |
| DB studio          | `pnpm with-env pnpm -F @workspace/db db:studio`            |

Environment: create `.env.local` at repo root with `DATABASE_URL`, `PRODUCT_NAME`, `URL`, `DEFAULT_LOCALE`.

## Code conventions

- TypeScript: functional, declarative; no classes
- Naming: `isLoading`, `hasError`, `handleClick`
- File layout: exported component → subcomponents → helpers → types
- Error handling: guard clauses, early returns
- JSX: declarative, minimal curly braces
- Commits: Conventional Commits

## App-specific

**Web:** RSC by default; `use client` only when needed; `Suspense` for client components; `nuqs` for URL state; `@workspace/ui-web`. Next.js 16.4: `proxy.ts` (not middleware); error boundaries use `retry` (not `reset`); TypeScript 7 via project-local `tsc`; locale via `next/root-params` (`~/lib/i18n`).

**Mobile:** SafeAreaProvider; minimize hooks; memoize; `expo-image`; `@workspace/ui-mobile`. To run or check the app, use `npx @expo/agent-cli` from `apps/mobile` (`status`, `dev`, `smoke`) instead of raw Expo/EAS CLI; it is experimental and falls back to Expo CLI. `expo start` also prints an Expo Device Hub link for driving simulators/emulators from the browser.

**Extension:** background for long tasks; content scripts for DOM; WXT messaging; `@workspace/ui-web`

## Troubleshooting

| Issue            | Fix                                          |
| ---------------- | -------------------------------------------- |
| Version mismatch | Check `package.json#packageManager`          |
| Services refused | `pnpm services:start`, verify Docker running |
| Env not loaded   | Create `.env` at root; use `pnpm with-env`   |
| Module issues    | `pnpm clean && pnpm install`                 |

<!-- agents-kit:start (managed by ~/.agents/project-kit; edit there) -->

## Shared workflow

- Code search: use CodeGraph first when `.codegraph/` exists.
- Stage outputs: `PRODUCT.md`, `docs/specs/`, `DESIGN.md`, `DECISIONS.md`, `marketing/`, `media/`.
- Quality bar: `CONSTRAINTS.md`. Never lower a limit to get to green.

## Done when

A task is finished only when all of these pass and their output is shown, not summarised:

- `pnpm format`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- UI changes: opened in a real browser, with a screenshot and a clean console

## Agent rules

- One task per branch, in its own git worktree when agents run in parallel.
- Open a PR; a different model reviews it (`codex review --base origin/main`). Merging follows this project's merge rule (Agent workflow above).
- No `--no-verify`, no push to `main`, no force push. `agent-guard` blocks these.

<!-- agents-kit:end -->
