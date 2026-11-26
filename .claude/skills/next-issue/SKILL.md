---
name: next-issue
description: Pick the next open `agent` GitHub issue and ship it as a PR
argument-hint: "[issue number]"
disable-model-invocation: true
---

# Next Issue

Work one GitHub issue end to end, following `AGENTS.md`.

## Steps

1. **Pick**: `$ARGUMENTS` if given, else the oldest open issue labeled `agent` with no assignee (`gh issue list -l agent --search "no:assignee sort:created-asc" --state open`). None → stop and say so.
2. **Claim**: `gh issue edit <n> --add-assignee @me`, then `gh issue view <n> --json assignees`. Anyone else assigned → remove yourself and go back to step 1 (another agent got it). Only you → comment that work started.
3. **Branch**: a git worktree from `main` (`claude -w` copies env files via `.worktreeinclude`), on branch `<type>/<n>-<slug>` (Conventional Commit type); run `pnpm install` there.
4. **Understand**: read the issue's Goal, Done when and Context; use `codegraph_explore` before reading files.
5. **Build**: the smallest change that meets every "Done when" item, with a test for new logic.
6. **Verify**: `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test`; UI changes also get a browser screenshot and a clean console.
7. **Review**: a fresh subagent reviews the diff, briefed with `.agents/agents/code-reviewer.md`; fix what it confirms.
8. **Ship**: commit, push, `gh pr create` with `Closes #<n>`, the gate output and screenshots. Never merge.
9. **Blocked or unclear**: comment the question on the issue, add label `blocked`, unassign, stop.
