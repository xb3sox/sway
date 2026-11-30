# Decisions

One entry per decision that would be expensive to reverse. Newest first.

## 2026-11-30 - Web app runs its own unit tests

- **Decision:** `apps/web` adds `vitest` (workspace catalog version) as a dev dependency and a `test` script, using the shared `@workspace/vitest-config`.
- **Why:** #73 needs regression tests for robots.txt, the sitemap and the public nav links; web had no unit test runner.
- **Alternatives rejected:** Playwright e2e only (slow, needs a running server).
- **Revisit when:** web tests need a DOM (add jsdom and React Testing Library then).

## YYYY-MM-DD - Title

- **Decision:**
- **Why:**
- **Alternatives rejected:**
- **Revisit when:**
