# Constraints

The quality bar for this project. Agents may raise a limit, never lower one without the user's say.

| Area            | Limit                                                                                                                               | Check                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Types           | 0 errors                                                                                                                            | `pnpm typecheck`                                                                                |
| Lint and format | 0 errors                                                                                                                            | `pnpm lint`, `pnpm format`                                                                      |
| Tests           | all pass; new logic has a test                                                                                                      | `pnpm test`                                                                                     |
| Coverage        | changed files >= 80% lines; extension >= 72% lines of files its tests load, `engine.ts` and `sync.ts` >= 80% lines                  | `pnpm test` (Vitest `coverage.thresholds` in `apps/extension/vitest.config.ts`, CI `📝 Checks`) |
| Accessibility   | WCAG 2.2 AA; 0 axe violations on changed pages                                                                                      | axe via Playwright                                                                              |
| Performance     | LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1 on key pages                                                                                | Lighthouse                                                                                      |
| Security        | 0 secrets in tracked files                                                                                                          | `node tooling/scripts/src/secrets.mjs --all`                                                    |
| Dependencies    | no new dependency without a line in `DECISIONS.md`                                                                                  | review                                                                                          |
| Cloud AI cost   | one user's capped month (1,000 drafts × ≤32.3k in / 512 out tokens) <= 30% of the cheapest plan's net monthly price ($1.45, yearly) | `limits.test.ts`, `router.test.ts`, `docs/unit-economics.md`                                    |

Cloud AI cost is over its limit for full-size drafts at the cap; the fix is an open owner decision (`docs/unit-economics.md`).

## Never

- No `@ts-ignore`, `eslint-disable`, skipped or deleted tests to get to green.
- No `--no-verify`, no push to `main`; merges follow `AGENTS.md` → Agent workflow (auto-merge on required checks; owner merges sensitive PRs).
- No invented results: show the command output.
