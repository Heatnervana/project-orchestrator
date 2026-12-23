# Project Orchestrator

[![Tests](https://github.com/Heatnervana/project-orchestrator/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Heatnervana/project-orchestrator/actions/workflows/test.yml)

A skill for AI coding tools that takes a software project from an idea to a launch that has been checked. You describe what you want to build in plain words. It plans the project, waits for your OK, then helps you build it piece by piece.

It works with **Claude Code, Codex, Cursor, Gemini CLI, Antigravity, GitHub Copilot and OpenCode**.

## What it does
- **Picks the tools** for the website, server, database, sign-in and hosting, with the reason and a backup for each.
- **Names the skills and MCP servers** that help, and what to do without them.
- **Designs the system:** data, who may see what, rate limits, caching, background jobs, and where secret keys live.
- **Splits the work** into small pieces, each with a check that must fail before it is built and pass after.
- **Reviews and scans** each piece before it counts as done.
- **Proves it is ready** with a launch checklist that needs evidence, including a load test and a security audit.

Small projects get a short plan. It does not add tools a project does not need.

For a guided tour, download this repo and open `docs/index.html` in your browser.

## Install
You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 18 or newer. The commands are the same on Windows, Mac and Linux:

```
cd ~
git clone https://github.com/Heatnervana/project-orchestrator
node project-orchestrator/install.mjs
```

It asks which AI tool you use, then copies the skill to the right place. Start a new session in your AI tool afterwards, and keep the downloaded folder for updates.

Later, from the same place (`cd ~` first):

| To | Run |
|---|---|
| Get the newest version | `node project-orchestrator/install.mjs update` |
| Go back to what you had before the last install or update | `node project-orchestrator/install.mjs undo` |
| Install without questions | `node project-orchestrator/install.mjs install --tool codex` (or `claude`, `cursor`, `gemini`, `antigravity`, `copilot`, `opencode`, `all`) |

Nothing is deleted. Copies that get replaced are kept in `~/.project-orchestrator/backups`. Running `undo` again goes back one more step, and undoing the first install removes the skill.

Without Node.js, copy the inner `project-orchestrator` folder (the one with `SKILL.md` in it) into your tool's skills folder yourself.

| AI tool | Skills folder | How to call it | Tested? |
|---|---|---|---|
| Claude Code | `~/.claude/skills/` | `/project-orchestrator` | Yes. Earlier versions planned projects, reviewed code and built a small trial app |
| Codex | `~/.agents/skills/` | `$project-orchestrator` | Yes. This version planned a small website and chose the right setup |
| Cursor | `~/.agents/skills/` | `/project-orchestrator` | From its docs, not run yet |
| Gemini CLI | `~/.agents/skills/` | Ask for it by name, then approve it | From its docs, not run yet |
| Antigravity | `~/.agents/skills/` | `/project-orchestrator` | From its docs, not run yet |
| GitHub Copilot | `~/.agents/skills/` | Ask for it by name | From its docs, not run yet |
| OpenCode | `~/.agents/skills/` | Ask for it by name | From its docs, not run yet |

`~` is your home folder, such as `C:\Users\<you>` on Windows. Cursor and OpenCode read both folders, so install it in only one.

In a chat app that cannot open files, it can only help you plan: paste in `SKILL.md` and describe your idea.

## Use
Start a session in an empty folder and say what you want:

> I want to build a booking app for a nail salon. Plan it for me.

Or ask about something you already have:

> Is my app safe to launch?

It asks before installing anything, spending money or putting anything online.

## Differences between tools
The plan, the checks and the project files are the same everywhere. The reviewer and the "do not stop while tests fail" hook are set up in each tool's own format by `scripts/setup-tool.mjs`. It shows the files first and never overwrites yours. In Codex the reviewer is only told not to edit, and OpenCode and Antigravity get no hook, so rely on the CI checks there. Details are in `project-orchestrator/references/ai-tools.md`.

## Optional extras
- `gitleaks`, `semgrep` and `osv-scanner`, for scanning code. Without them, a scan says "incomplete", never "clean".
- GitHub CLI (`gh`), for the check before going live.

## Tests
Every change is tested on GitHub, on Windows, Mac and Linux. The tests cover the installer, the scripts and the files the skill refers to. They do not check how good a plan is. To run them yourself: `node --test tests/*.test.mjs`

## Good to know
It has been tested on sample plans, code reviews and a small trial build. The current version has not yet done a full build or a real deployment. Check important decisions yourself, especially for payments, health data or children.

## Credits
Parts come from the [BrewedOps Agentic Framework kit](https://github.com/brewed-ops/agentic-framework-kit) by Kenneth Villar (MIT). So do the tests for those scripts. Its review rules were adapted from [alibaba/open-code-review](https://github.com/alibaba/open-code-review) (Apache 2.0). The full list and both licences are in `project-orchestrator/licenses/`. This project is not affiliated with or endorsed by either, or by the makers of the AI tools above.
