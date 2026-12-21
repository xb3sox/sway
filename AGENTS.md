# AGENTS.md

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root — prefer `apps/web/node_modules/next/dist/docs/` or the workspace hoist) before writing any Next.js code. Heed deprecation notices.

This block is written for Next.js 16.4. Verify patterns against bundled docs when upgrading.

<!-- END:nextjs-agent-rules -->

Guide for AI agents working on the YOVLO monorepo, built on TurboStarter.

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

- Commit, push, or modify git state unless explicitly asked (working an `agent` issue below counts as asked)
- Run destructive commands (`reset --hard`, force-push) without permission
- Invent ad-hoc scripts; use repo commands from the table below
- Reformat unrelated code or make drive-by changes
- Delete or rewrite unrelated code
- Use `any` or unsafe type casts
- Use enums (prefer maps/objects)
- Use classes (prefer functions)

## Agent workflow

GitHub is the source of truth: issues hold the goal, **Done when** (measurable) and dependencies (blocked-by); this repo's Project board (`gh repo view --json projectsV2`) holds priority and status. The owner picks: board order plus the `agent` label means ready.

1. **Start clean**: remove your worktrees whose PR is merged or closed (clean ones only); `gh pr update-branch` your open auto-merge PRs that are behind. If the base branch's CI is red, fix that first.
2. **Pick**: the issue number you were given, else `gh issue list -l agent --search "no:assignee -is:blocked -label:blocked -label:human sort:created-asc" --limit 1`. Skip it if it has a linked open PR. No **Done when** list (or Acceptance / Definition of done) → comment what is missing, label `blocked`, pick the next. None → stop.
3. **Claim**: `gh issue edit <n> --add-assignee @me`; board Status → `In Progress`.
4. **Build**: `git worktree add` from `origin/main`, branch `<type>/<n>-<slug>`. CodeGraph first when `.codegraph/` exists. Failing test first, then the smallest change that meets every Done-when item. Subagents only for wide search or independent review.
5. **Verify**: `pnpm format && pnpm lint && pnpm typecheck && pnpm test && pnpm audit:deps` (an advisory your change did not add: note it in the PR, fix it in its own issue). UI: browser screenshot, clean console, axe. Sensitive paths: `security-and-hardening` review. Touched pages: Lighthouse. Architecture: core `code-reviewer` + lint. CI `📝 Checks` runs these on every PR with a throwaway Postgres for the database-backed tests (they skip locally without `TEST_DATABASE_URL`); wait for it to pass. Deploy the web app only through `CI / Publish / Web`, which applies migrations first.
6. **Review**: the other vendor reviews (`codex review --base origin/main` if Claude built it; core `code-reviewer` if Codex did), asked for real bugs only, not style. Fix confirmed findings.
7. **PR**: `Closes #<n>`, gate output, screenshots, Done-when checklist; board → `In Review`. Then `gh pr merge --auto --squash`; GitHub merges when required checks pass.
8. **Sensitive** (auth, db/migrations, billing, tenancy, data deletion, CI/workflows, dependencies, deploy): label the PR `human`, no auto-merge; the owner merges. Exception: a security patch (a pnpm override or upgrade bounded to the vulnerable major, e.g. `"ws@>=8 <8.23.0": ^8.23.1`, with only the matching lockfile change) may auto-merge once `pnpm audit:deps`, every required check and the review are green. Production releases need the owner's approval on the `Production` environment.
9. **Feedback**: fix CI failures and review comments on the same branch. Before each retry, comment what failed and what you will change. Max **2 retries** per problem, then label the issue `blocked` (or `human` for owner-only work), comment what is needed, unassign, stop.
10. **Record**: progress as issue comments, review output in the PR (no loose files), decisions as ADRs. Never claim done without evidence.
11. **Learn**: a mistake seen a second time becomes a lint rule, test or CI step in the same PR.

No paid-API fallback; tests and CI never call real paid providers.

**On the CI runner** (`.github/workflows/agent.yml`) the workflow prompt wins where it differs from the steps above: no worktree, no board updates, no auto-merge (the owner merges every PR), and the `code-reviewer` subagent stands in for `codex review`. Tools that live only on the owner's machine (CodeGraph, the `security-and-hardening` skill, `codex`) are skipped there; say so in the PR.

## Issues and board

Keep the tracker small and scannable. Templates: `.github/ISSUE_TEMPLATE/` (Task, Bug, Agent task), `.github/PULL_REQUEST_TEMPLATE.md`.

- **One issue = one outcome = one PR.** Title `type(scope): verb + outcome`, ≤ 70 chars. Body: `### Goal` (1–3 lines), `### Done when` (testable checkboxes), `### Context` (files, links, out of scope). No repeated workflow rules, model names or bot footers.
- **Labels:** one type (`type:feature|bug|chore|docs|decision`, or `epic`) plus `human` when only the owner can do it. Workflow labels: `agent` (owner only, starts the runner), `blocked`, `codex-fixed`; PR labels `e2e`, `e2e-web`, `e2e-extension`, `e2e-mobile` run end-to-end tests. Optional `area:*`.
- **Board** (GitHub Project "YOVLO", users/xb3sox/projects/15): Status (Todo → In Progress → In Review → Done; Blocked), Priority (P0 → P2), Size, Epic. Every open task is a sub-issue of one epic (label `epic`).
- **Milestone = scope:** 🧪 Tester beta → 🏪 Store launch → 💎 Premium → 🌍 More platforms. Every open task has one.
- **Dependencies:** native "Blocked by" links, not text.
- **Duplicates / obsolete:** close with a comment linking the surviving issue or the PR that made it moot (close as duplicate / not planned). Never delete issues.
- **Splits:** new work found while building gets its own issue linked from the PR; don't grow the open one.
- UI changes on mobile: verify on a device or emulator too.

## Product rules (YOVLO)

- MUST keep names, chats and places on the device; cloud sync sends only `toSnapshot` (`apps/extension/src/modules/yovlo/lib/storage.ts`), guarded by `storage.test.ts`.
- MUST gate every automatic Tinder action on the user's `actions` setting (auto / ask / off).
- MUST NOT send AI keys to the Tinder tab (`lib/secrets.ts`).
- Product spec: `apps/extension/PRD.md`.
- `sway` is the old code name. It stays only in names that live outside the code: DB tables, `sway_*` analytics events, `/api/sway`, `/dashboard/sway`, `SWAY_*` env vars, flag keys, the auth cookie prefix, and the extension's alarm and script ids. Don't rename those without a migration; use `yovlo` everywhere else.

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
  extension/   YOVLO: WXT + React side panel for Tinder (src/app/{background,content,options,sidepanel}, src/modules/yovlo/)

packages/
  api/         @workspace/api       Hono modules (admin,ai,auth,billing,organization,storage,yovlo)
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
| Extension build    | `pnpm --filter extension build:chrome` / `build:edge`      |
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

## Docs

- Code search: CodeGraph first when `.codegraph/` exists.
- Stage outputs: `PRODUCT.md`, `docs/specs/`, `DESIGN.md`, `DECISIONS.md`, `marketing/`, `media/`.
- Quality bar: `CONSTRAINTS.md`. Never lower a limit to get to green.
