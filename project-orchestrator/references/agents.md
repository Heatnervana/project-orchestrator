# Agent orchestration

Use agents when work is truly separate. For a Small project, do it yourself: briefing costs more than it saves.

## Roles

| Role | Owns | Starts when |
|---|---|---|
| **Orchestrator** (you) | Plan, contracts, integration, talking to the person | Always |
| **Data** | Migrations, policies, access tests | Architecture approved |
| **Backend** | API, jobs, cache, limits | Schema merged |
| **Frontend** | Pages, components, browser checks | API contract fixed |
| **Platform** | CI, environments, monitoring | Day one |
| **Reviewer** | Reads the change, writes no code | Each slice finished |
| **Security** | Launch gate evidence | Features frozen |

These are jobs, not seven agents at once. Run two or three together at most, or integration becomes the bottleneck.

## Rules that keep parallel work safe
- **Fix the contract first.** Backend and frontend start together only after the API list and schema are written down. A contract change goes through you.
- **One owner per file.** If two tasks touch a file, run them in sequence. Shared files (routes, config, lockfile, theme) belong to you.
- **Separate worktrees** for agents that write code at the same time.
- **The author does not approve their own work.** Give the reviewer the diff and the spec, not your opinion.
- **Match the review to the risk:** see `build-loop.md`.
- **Three review rounds per slice, then stop.** If it still fails, tell the person what is stuck and offer choices. Endless fixing costs money and hides a wrong design.
- **Review the whole app once** after the last merge: the main journeys end to end, and the places where slices meet. Slices that pass alone can fail together.
- **Reports are claims.** Run the tests yourself after merging. Two passing halves can fail together.
- Agents do not deploy, install, spend, or handle real secrets. They report the need and you ask.

## Make the rules hold
Instructions can be forgotten. Set these up in the Foundation phase, so that the important ones cannot be. Show the person each file first, because these change how Claude behaves in their project. If `.claude/settings.json` exists, merge into it.

| Rule | What enforces it |
|---|---|
| Every session knows the rules | Fill in `assets/AGENTS.template.md` as `AGENTS.md`, with a `CLAUDE.md` holding `@AGENTS.md`. If either exists, merge into it |
| The reviewer changes nothing | Copy `assets/reviewer.agent.md` to `.claude/agents/reviewer.md` and `references/file-rules.md` to `docs/project/`. It has no tool that can edit or run commands. If it is not offered yet, start a new session. A general agent told to follow the file is only asked to change nothing, so say so in the report |
| Work is not finished while tests fail | Copy `scripts/verify-on-stop.mjs` to `.claude/hooks/` and add the hook below |
| No merge without passing checks | Branch protection with required checks |
| No launch with unproven checks | `check-launch-gate.mjs` in the production job |
| Production needs a person | A required reviewer on the production environment |

```json
{ "hooks": { "Stop": [ { "hooks": [ {
  "type": "command", "command": "node", "timeout": 300,
  "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/verify-on-stop.mjs", "npm test"]
} ] } ] } }
```
Use the project's own fast test command (`php artisan test`, say) and leave slow suites to CI. The hook sends Claude back once per turn, so it cannot loop. If tests still fail, Claude must say so.

```yaml
# Production job, before the deploy step
- run: node scripts/check-launch-gate.mjs docs/project/LAUNCH.md --size standard
```
Use `small`, `standard` or `heavy`, and add `--ai` if the app has AI features. It fails on any line that is missing, failed, not run, or has no evidence. It cannot tell whether evidence is true, so the person still reads it. They also review every change to `.claude/`, `.github/` and these scripts, because an agent that can edit a guard can remove it.

Branch protection and required reviewers may depend on the GitHub plan. If one is unavailable, say so.

## Brief template
```
Goal: <one sentence, what the user can do afterwards>
Read first: <spec, contract, two or three files>
You own: <files or folders>. Do not touch: <files>
Contract: <endpoints, types or tables, exact>
Tests to write first: <names and what they assert>
Rules: <the two or three that matter here>
Done when: <command> shows <result>
Report: what changed, test output, anything uncertain or not done
```
An agent sees only its brief. If you cannot fill this in, the task is not ready.

## In the plan
The build order table in `PLAN.template.md` is the task list. Add a "Who" column only when several agents will work at the same time.

## Tracking
Update the plan after each merge: done, evidence, next. A fresh session should be able to continue from the file alone.
