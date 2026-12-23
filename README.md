# Project Orchestrator

A Claude skill that takes a software project from an idea to a launch that has been checked. You describe what you want to build in plain words. It plans the project, waits for your OK, then helps you build it piece by piece.

## What it does
- **Picks the tools** for the website, server, database, sign-in and hosting, with the reason and a backup for each.
- **Names the skills and MCP servers** that help, and what to do without them.
- **Designs the system:** data, who may see what, rate limits, caching, background jobs, and where secret keys live.
- **Splits the work** into small pieces, each with a check that must fail before it is built and pass after.
- **Reviews and scans** each piece before it counts as done.
- **Proves it is ready** with a launch checklist that needs evidence, including a load test and a security audit.

Small projects get a short plan. It does not add tools a project does not need.

For a guided tour, download this repo and open `docs/index.html` in your browser. It shows each phase, how to install the skill and what to say to it.

## Install
**Claude Code:** copy the inner `project-orchestrator` folder (the one with `SKILL.md` in it) into your skills folder, then start a new session.
- Windows: `C:\Users\<you>\.claude\skills\`
- Mac and Linux: `~/.claude/skills/`

## Use
Start a session in an empty folder and say what you want:

> I want to build a booking app for a nail salon. Plan it for me.

Or ask about something you already have:

> Is my app safe to launch?

It asks before installing anything, spending money or putting anything online.

## Optional extras
- Node.js 18 or newer and Git, for the scripts.
- `gitleaks`, `semgrep` and `osv-scanner`, for scanning code. Without them, a scan says "incomplete", never "clean".
- GitHub CLI (`gh`), for the check before going live.

## Good to know
It has been tested on sample plans, code reviews and a small trial build. The current version has not yet done a full build or a real deployment. Check important decisions yourself, especially for payments, health data or children.

## Credits
Parts come from the [BrewedOps Agentic Framework kit](https://github.com/brewed-ops/agentic-framework-kit) by Kenneth Villar (MIT). Its review rules were adapted from [alibaba/open-code-review](https://github.com/alibaba/open-code-review) (Apache 2.0). The full list and both licences are in `project-orchestrator/licenses/`. This project is not affiliated with or endorsed by either.
