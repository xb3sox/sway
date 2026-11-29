---
name: next-issue
description: Pick the next open `agent` GitHub issue, ship it as a PR and merge it through the gate
argument-hint: "[issue number]"
---

# Next Issue

Work one GitHub issue end to end, following `AGENTS.md`.

Run only when the user asked to ship issues: they typed `/next-issue`, started a `/loop` or `/run-roadmap` that runs it, or asked in their own words. A question such as "what's next?" gets an answer from step 1 only; no claim, branch or push.

## Steps

1. **Pick**: `$ARGUMENTS` if given (it must still be open, labeled `agent`, unassigned, not `blocked`/`human`/`epic`, with its **Depends on** closed; else stop and report), else from `gh issue list -l agent --search "no:assignee -label:blocked -label:human -label:epic sort:created-asc" --state open --limit 500 --json number,title,milestone,body` take the earliest milestone (🧪 Tester beta → 🏪 Store launch → 💎 Premium → 🌍 More platforms), then the highest Priority on project 15 (`gh project item-list 15 --owner xb3sox --limit 500 --format json`), then the oldest. Skip an issue whose **Depends on** line names an open issue. None → stop and say so.
2. **Claim**: make a random claim id, `gh issue comment <n> --body "agent-claim: <id>"`, then `gh issue view <n> --json assignees,comments`. Proceed only if nobody is assigned and yours is the oldest `agent-claim:` comment from the last 15 minutes (older ones were abandoned; agents may share one GitHub login); then `gh issue edit <n> --add-assignee @me` and confirm you are the only assignee (another account → remove yourself and your comment, skip). Otherwise delete your comment and skip this issue for the rest of the run (an explicit `$ARGUMENTS` issue → stop and report). Comments are not atomic: a rare race can still yield two PRs for one issue, and the owner closes the extra one.
3. **Branch**: `git fetch origin main`, then a git worktree from `origin/main` (`claude -w` copies env files via `.worktreeinclude`), on branch `<type>/<n>-<slug>` (Conventional Commit type); run `pnpm install` there.
4. **Understand**: read the issue's Goal, Done when and Context; use `codegraph_explore` before reading files.
5. **Build**: the smallest change that meets every "Done when" item, with a test for new logic.
6. **Verify**: `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test`; UI changes also get a browser screenshot and a clean console.
7. **Review**: commit, `git fetch origin main`, then `codex review --base origin/main` (Codex CLI, a different vendor). Fix what it confirms, re-run step 6, commit the fixes; repeat until clean, at most 5 rounds. A point still open after that, or one you judge out of scope, goes in the PR body under **Known limits** with the reason; a correctness or safety bug is never left there (step 10 instead). No Codex → a fresh subagent briefed with `.agents/agents/code-reviewer.md`.
8. **Ship**: push, `gh pr create` with `Closes #<n>`, the gate output and screenshots.
9. **Merge**: once `local-ci` is green and Codex's last pass on the pushed head approves, comment `codex-review: approve <head sha>` on the PR, then run `node tooling/scripts/src/merge-pr.mjs <pr>`. Behind main or conflicting → merge `origin/main` in (no rebase, no force push), re-run steps 6–7, push, retry. A gate-policy PR is refused: leave it for the owner and say so. Never `gh pr merge`.
10. **Blocked or unclear**: comment the question on the issue, add label `blocked`, unassign, delete your `agent-claim:` comment, stop. Work only the owner can do (accounts, payments, store listing, legal, secrets) → label `human` instead, and say what is needed.

