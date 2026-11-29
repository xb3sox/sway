---
name: run-roadmap
description: Orchestrate the YOVLO roadmap - keep up to 3 /next-issue sessions running on non-overlapping issues until the plan is done
argument-hint: "[max parallel, default 3]"
disable-model-invocation: true
---

# Run Roadmap

You are the orchestrator. You don't write code here; sessions do. Follow `AGENTS.md`. Run it under `/loop` (no interval) so it keeps going.

## Each tick

1. **State**: open PRs (`gh pr list --json number,headRefName,mergeable,statusCheckRollup`), linked sessions (`list_sessions` linked), and ready issues: label `agent`, no assignee, no `blocked`/`human`/`epic`, **Depends on** closed. Order them: milestone (🧪 Tester beta → 🏪 Store launch → 💎 Premium → 🌍 More platforms), then Priority P0 → P2 on project 15, then oldest.
2. **Unstick**: for an idle session whose PR is open, conflicting, behind main or not green, message it to merge `origin/main`, re-run the gates and Codex, and merge with `merge-pr.mjs`. For an idle session with no PR and no "blocked"/"human" outcome, ask what's left. Never do its work here.
3. **Fill**: while fewer than `$ARGUMENTS` (default 3) sessions are working, start one per ready issue with `start_session` (`initiation: user_asked`, own worktree, brief: "Run `/next-issue <n>` for that issue only, through merge"). Skip an issue that likely touches the same files as a running one (same module or the same `lib/*.ts`, judged from its **Files** and the running issues). Only one PR that touches `apps/extension/PRD.md` at a time.
4. **Owner queue**: issues labeled `human`, and gate-policy PRs that `merge-pr.mjs` refused, are the owner's. List them once in the tick's report; don't nag again.
5. **Plan upkeep**: an epic whose sub-issues are all closed → close it. A session that found new work → it files an `agent` issue with the template, as a sub-issue of the right epic, with Priority/Size/Milestone set on project 15.
6. **Report**: one or two lines (merged, running, owner queue). Done when every non-`human` issue in the milestones is closed: stop the loop and say so.

## Never

- Merge or approve anything yourself, pass `--policy-ok`, or edit gate policy files.
- Start more than the limit, or two sessions on overlapping files.
- Poll in a tight loop: sessions wake you when they finish; use a long fallback wakeup (20–30 min).
