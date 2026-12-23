# Working in any AI tool

This skill is plain text and Node scripts, so it works in any tool that reads Agent Skills (`SKILL.md` folders). Only a few things differ. Find the tool you are running in, and use its column. If you do not know which one you are, ask.

Paths were checked in each maker's docs in December 2026. These move often: if one does not work, trust the tool's current docs.

## Where things go

| Tool | Skills for every project | Skills for one project | Project rules | Call it by name |
|---|---|---|---|---|
| Claude Code | `~/.claude/skills/` | `.claude/skills/` | `AGENTS.md`, or `CLAUDE.md` if there is one | `/project-orchestrator` |
| Codex | `~/.agents/skills/` | `.agents/skills/` | `AGENTS.md` | `$project-orchestrator` |
| Cursor (its docs now say Grok Build) | `~/.agents/skills/` | `.agents/skills/` | `AGENTS.md` | `/project-orchestrator` |
| Gemini CLI | `~/.agents/skills/` | `.agents/skills/` | `GEMINI.md`; `AGENTS.md` only after a setting | Ask for it by name, then approve it |
| Antigravity | `~/.agents/skills/` | `.agents/skills/` | `AGENTS.md`; not checked, so confirm it is read | `/project-orchestrator` |
| GitHub Copilot | `~/.agents/skills/` | `.agents/skills/` | `AGENTS.md` | Ask for it by name |
| OpenCode | `~/.agents/skills/` | `.agents/skills/` | `AGENTS.md` | Ask for it by name |

Cursor and OpenCode also read `~/.claude/skills/`. Install the skill in one of the two folders, not both, or it is listed twice.

**Keep one rules file: `AGENTS.md`.** If the project has a `CLAUDE.md`, make its first line `@AGENTS.md`, because Claude Code then reads only `CLAUDE.md`. Everyone on the project can use a different tool and still follow the same rules and the same `PLAN.md`.

## Reviewer and stop hook

From the project's root folder, first without `--write` to show the person what it adds:
```
node <this skill's folder>/scripts/setup-tool.mjs --tool <name> --test "<fast test command>"
```

| `--tool` | Reviewer | Is it truly read-only? | Tests must pass before stopping |
|---|---|---|---|
| `claude` | `.claude/agents/reviewer.md` | Yes, it has no editing tools | `.claude/settings.json` |
| `codex` | `.codex/agents/reviewer.toml` | No, it is only told not to edit | `.codex/hooks.json`, once trusted in `/hooks` |
| `cursor` | `.cursor/agents/reviewer.md` | Yes (`readonly`) | `.cursor/hooks.json` |
| `gemini` | `.gemini/agents/reviewer.md` | Yes, it has no editing tools | `.gemini/settings.json` |
| `copilot` | `.github/agents/reviewer.agent.md` | Yes, it has no editing tools | `.github/hooks/verify-on-stop.json` |
| `opencode` | `.opencode/agents/reviewer.md` | Yes, editing and commands are denied | None: CI does it |
| `other`, Antigravity | `docs/project/reviewer.md`, given to a fresh session | No, it is only told not to edit | None: CI does it |

It never overwrites a file. Where one exists, it prints what to add. CI and branch protection do not depend on the tool, so they are the guard that always holds.

## When the tool cannot do something

| Missing | Do this |
|---|---|
| Helper agents | Do the jobs one after another. Review in a **fresh session** that gets only the spec, the diff and the reviewer text. If that is not possible either, say the author reviewed their own work |
| Skills from other makers | Use the guides in this folder |
| MCP | Use the vendor's command-line tool or dashboard |
| A browser | Give the person exact steps to click through, and record what they saw |
| Running commands | Give the commands one at a time and ask for the output. A check with no output is "not run" |
| Files at all (a chat app or website) | Plan only: phases 1 to 5. Give `PLAN.md` and the SQL as text to save. Do not claim anything was built, scanned or tested |

## Adding an MCP server

| Tool | How |
|---|---|
| Claude Code | `claude mcp add --scope project --transport http <name> <url>`, the connectors screen in the app, or `.mcp.json`: `{ "mcpServers": { "<name>": { "type": "http", "url": "<url>" } } }` |
| Codex | `codex mcp add <name> --url <url>` |
| Cursor | `.cursor/mcp.json`: `{ "mcpServers": { "<name>": { "url": "<url>" } } }` |
| Gemini CLI | `gemini mcp add --transport http <name> <url>` |
| Others | See the tool's MCP page |

Never put a key in these files if they are saved in git. Use the sign-in the server offers, or the name of an environment variable.

## Spec Kit
`specify init <project> --integration <key>`. Keys: `claude`, `codex`, `cursor-agent`, `gemini`, `copilot`, `opencode`, `agy` (Antigravity) or `generic`. In Codex its commands start with `$` (`$speckit-specify`); in Claude Code and Copilot with `/`.
