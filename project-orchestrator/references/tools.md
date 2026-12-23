# Skills, MCPs and tools per layer

First look at what this session has: the available skills list, connected MCP tools, and command-line tools (`git`, `gh`, `node`, `php`, `composer`, `docker`, `uv`, `specify`, `k6`, `gitleaks`, `pwsh`, `claude`). For PHP with Postgres, run `php -m` and look for `pdo_pgsql`: it is often present but switched off in `php.ini`, and Laravel cannot connect without it. Never call something installed without seeing it.

Skill names below are examples. Match on the job: any installed skill that does it will do. If none is installed, search the plugin or skill catalogue if the session has one; otherwise use the guide in this folder.

| Layer | Job | Example skills | MCP | Without them |
|---|---|---|---|---|
| Planning | Specs and tasks | Spec Kit, `superpowers:writing-plans`, `zizi-skills:planning` | - | Write specs in the plan |
| Frontend | Visual design | `frontend-design`, `superdesign` | Figma, if designs exist | `frontend.md` |
| Frontend | Accessibility and review | `design:accessibility-review`, `ui-design-review:review` | Browser tools | Keyboard and contrast check by hand |
| Backend | Service design | `zizi-skills:service-architecture` | Laravel Boost (Laravel only) | `backend.md` |
| Backend | Test-first work | `superpowers:test-driven-development`, `zizi-skills:tdd-skill` | - | Failing test, code, pass |
| Database | Schema and queries | `zizi-skills:database-optimization` | Supabase or Neon | `database.md` |
| Auth | Integration | `zizi-skills:integrations` | Clerk | Provider docs |
| Every piece | Scan and review | `code-review` for a second opinion | - | `build-loop.md`, `scan.mjs` and the reviewer agent |
| Deployment | CI/CD and hosting | `zizi-skills:infrastructure` | Cloudflare, Vercel, Netlify or Railway | `deployment.md` |
| Security | Review of a change | `security-review`, `zizi-skills:security-and-hardening` | - | `launch-gate.md` |
| Security | Whole-codebase audit | Cloudflare `security-audit` | - | Focused review by a fresh agent |
| Operations | Errors and logs | `zizi-skills:monitoring` | Sentry | Host logs plus an uptime check |
| Agents | Parallel work | `superpowers:dispatching-parallel-agents`, `zizi-skills:orchestration` | - | `agents.md` |

Recommend only the MCPs this project will use. Each one adds access that must be trusted, and context that must be read.

## Install notes

Small projects rarely need this section.

Show the command, say what it does, and wait for a yes.

**Spec Kit** (for big features only; needs Python 3.11+ and uv or pipx)
```
uv tool install specify-cli
specify init my-project --integration claude
```
- Existing folder: `specify init --here --integration claude`.
- Windows: its scripts need PowerShell 7 (`pwsh`). Without it, add `--script py`.
- If it stops with "claude not found" (common with the desktop app), add `--ignore-agent-tools`. The project still gets every `/speckit-` skill.
- Older articles show `--ai claude`; current docs use `--integration claude`.
- In Claude Code, run in order: `/speckit-constitution` (once), `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`, `/speckit-implement`, `/speckit-converge`. See `build-loop.md`. Put the non-negotiables (test-first, RLS, no client secrets) in the constitution so every later step inherits them.

**Scanners** (free, run on your computer; `scan.mjs` uses them)
- `gitleaks`, `semgrep` and `osv-scanner`. Check each project's own install page for the current command.
- Your code stays on the computer. `semgrep` downloads its rules, and `osv-scanner` sends package names and versions, unless set to offline.
- Without them, a scan reports INCOMPLETE. That is not a pass.

**BrewedOps Agentic Framework kit** (https://github.com/brewed-ops/agentic-framework-kit, MIT). Its scan, review and deploy scripts are already inside this skill, so there is nothing to install. If the person has it installed too, use one copy, and do not run `brewedops-app`: this skill already chooses the stack.

**Laravel Boost** (inside a Laravel project)
```
composer require laravel/boost --dev
php artisan boost:install
```

**Cloudflare security audit** (needs Node 18+, git and sub-agents)
- Clone `https://github.com/cloudflare/security-audit-skill`, read it, then copy `skills/security-audit` into `~/.claude/skills/`. Start a new session.
- Ask in plain words: "security audit this codebase at medium effort".
- **Tell the person the cost first.** Its README measured a full audit of a medium repository at about 1 to 2.5 hours and $17 to $51, and a small one at 20 to 40 minutes. Its six-phase mode costs several times more.
- Findings are claims from reading code, not proof. Confirm each before fixing. Audit only code they own or may test.

**MCP servers.** In the desktop or web app, use the connectors screen. In a terminal:
```
claude mcp add --scope project --transport http <name> <url>
```
If `claude` is not on the PATH, put the server in `.mcp.json` in the project folder:
```json
{ "mcpServers": { "<name>": { "type": "http", "url": "<url>" } } }
```

| MCP | URL |
|---|---|
| Supabase | `https://mcp.supabase.com/mcp?project_ref=<id>&read_only=true` |
| Clerk | `https://mcp.clerk.com/mcp` |
| Cloudflare | `https://mcp.cloudflare.com/mcp` |
| Vercel | `https://mcp.vercel.com/` |
| Netlify | `https://mcp.netlify.com/mcp` |
| Railway | `https://mcp.railway.com/` |
| Sentry | `https://mcp.sentry.dev/mcp` |

Point the Supabase MCP at a development project. Drop `read_only` only there. Text stored in a database can carry instructions aimed at an agent, so keep manual approval on. GitHub needs no MCP when `gh` is installed.
