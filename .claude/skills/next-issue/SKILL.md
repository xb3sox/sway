---
name: next-issue
description: Pick the next open `agent` GitHub issue and ship it as a PR
argument-hint: "[issue number]"
disable-model-invocation: true
---

# Next Issue

Work one GitHub issue end to end, following `AGENTS.md`.

## Steps

1. **Pick**: `$ARGUMENTS` if given, else the oldest open issue labeled `agent` with no assignee (`gh issue list -l agent --search "no:assignee -label:blocked sort:created-asc" --state open`). None → stop and say so.
2. **Claim**: make a random claim id, `gh issue comment <n> --body "agent-claim: <id>"`, then `gh issue view <n> --json assignees,comments`. Proceed only if nobody is assigned and yours is the oldest `agent-claim:` comment from the last 15 minutes (older ones were abandoned; agents may share one GitHub login); then `gh issue edit <n> --add-assignee @me` and confirm you are the only assignee (another account → remove yourself and your comment, skip). Otherwise delete your comment and skip this issue for the rest of the run (an explicit `$ARGUMENTS` issue → stop and report). Comments are not atomic: a rare race can still yield two PRs for one issue, and the owner closes the extra one.
3. **Branch**: `git fetch origin main`, then a git worktree from `origin/main` (`claude -w` copies env files via `.worktreeinclude`), on branch `<type>/<n>-<slug>` (Conventional Commit type); run `pnpm install` there.
4. **Understand**: read the issue's Goal, Done when and Context; use `codegraph_explore` before reading files.
5. **Build**: the smallest change that meets every "Done when" item, with a test for new logic.
6. **Verify**: `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test`; UI changes also get a browser screenshot and a clean console.
7. **Review**: commit, `git fetch origin main`, then `codex review --base origin/main` (Codex CLI, a different vendor). Fix what it confirms, re-run step 6, commit the fixes; repeat until clean. No Codex → a fresh subagent briefed with `.agents/agents/code-reviewer.md`.
8. **Ship**: push, `gh pr create` with `Closes #<n>`, the gate output and screenshots. Never merge.
9. **Blocked or unclear**: comment the question on the issue, add label `blocked`, unassign, delete your `agent-claim:` comment, stop.
