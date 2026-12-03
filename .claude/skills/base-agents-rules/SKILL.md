---
name: base-agents-rules
description: Base workflow rules every agent must follow in this project — when to plan, which model plans/executes/reviews, where session files live, and how helper scripts are written. Applies to every task in this repo.
---

# Base agent rules

## 1. Plan mode for big prompts
If the prompt or task description is long (more than ~150 words) **or** contains more than 2 tasks, your first action is to call `EnterPlanMode` (load it with `ToolSearch("select:EnterPlanMode")` if it is deferred) before touching any file. The user confirms or declines in a dialog; if they decline, continue in the current mode and don't ask again.

The `UserPromptSubmit` hook `.claude/hooks/suggest-plan-mode.mjs` detects such prompts and adds a `[plan-mode hook]` reminder — always obey it.

## 2. Models
- **Planning:** Opus 5.5 (the project model is `opusplan`: Opus in plan mode, Sonnet outside it).
- **Execution:** Sonnet 5.5.
- **Review:** Opus 5.5 (see rule 4).

## 3. Plans must be executable by Sonnet
Every plan is detailed enough for Sonnet to carry out without guessing:
- exact files to create/change, with paths;
- what to change in each, step by step, in order;
- names of functions, types, props and stores involved;
- edge cases and things that must NOT change;
- how to verify (lint, type check, which tests, what to check manually).

## 4. Opus reviews every execution
After Sonnet finishes executing a plan, launch a reviewer subagent with `model: "opus"`. Give it the plan and the list of changed files; it checks that the execution matches the plan and is correct.
- If the review finds problems, Sonnet fixes them (or re-executes the failed steps), then Opus reviews again.
- Repeat until the review passes. Report the review result to the user.

## 5. Ambiguous prompts
If the prompt is ambiguous, ask the user (`AskUserQuestion`) whether to switch to plan mode first, before doing any work.

## 6. Everything stays in the project
Plans, memory, artifacts and session/temp files are stored inside this project, never in the global `~/.claude` folder:

| What | Where |
|---|---|
| Plans | `.claude/plans/` |
| Memory | `.claude/memory/` |
| Artifacts / generated reports | `.claude/artifacts/` |
| Session scratch / temp files | `.claude/tmp/` |

All these folders are git-ignored, so they can be deleted at any time to free space.

## 7. Helper scripts are JavaScript
Any script an agent writes for itself while executing a task (in the session/temp folder) is written in **JavaScript** (`.mjs`) and run with **Node.js** (`node script.mjs`). No Python, no bash scripts beyond one-line commands.

## 8. Never commit or push
Agents never run `git commit` or `git push` on their own. Committing and pushing is always done by the user. Leave changes uncommitted in the working tree and report what was changed.
