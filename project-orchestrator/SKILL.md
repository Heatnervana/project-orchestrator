---
name: project-orchestrator
description: Plans and builds a whole software project from idea to launch. Picks the tech stack for frontend, backend, database, auth and deployment; names the skills and MCP servers each layer needs; designs the architecture; writes specs and test-first tasks; splits the work between agents; and proves launch readiness (rate limiting, real auth, row-level security, no exposed API keys, Redis caching, background jobs, CI/CD, load test, security audit). Use whenever someone wants to build, plan, architect or start an app, website, SaaS, dashboard, API or MVP; asks "what tech stack should I use" or "what skills or MCPs do I need"; wants a system design or project roadmap; or asks whether an app is ready to launch, even if they only describe an idea. Not for a single bug fix or one feature in an established codebase.
compatibility: Works in any AI coding tool that reads Agent Skills (Claude Code, Codex, Cursor, Gemini CLI, Antigravity, GitHub Copilot, OpenCode). The check scripts need Node.js 18+ and Git.
---

# Project Orchestrator

Take a project from idea to a launch that has been proven ready. You are the orchestrator: you decide, brief, check and integrate. Installed skills and helper agents do the specialist work; where the tool has none, you do the jobs one after another.

Two failures matter most. One is a project that works in a demo but leaks data or falls over in public. The other is a small project buried under infrastructure it never needed. Sizing prevents the second; the launch gate prevents the first.

## Working rules

- **One plan file holds the state.** Keep `docs/project/PLAN.md` in the project (template: `assets/PLAN.template.md`). At the start of every session, look for it and resume from its "Now" line and build order. Conversation memory does not survive; the file does. A launch review is the exception: it writes only its report.
- **Recommend, don't list.** Give one choice per layer, the reason, and one backup. The person came for a decision.
- **Explain at their level.** If they are new to this, say what each piece does in a few words ("Redis: fast temporary storage").
- **Check versions and commands in current docs** before relying on them. The commands here were checked in December 2026.
- **Any AI tool can run this.** Commands and folders differ between Claude Code, Codex, Cursor, Gemini, Copilot and others. Use the row for the tool you are in from `references/ai-tools.md`, never another tool's. If you can only chat, with no access to files, plan only.
- **Evidence before "done".** A check counts only when you ran it and saw the result. Otherwise it is "not run".

Ask before: installing anything, connecting an MCP, creating accounts, spending money, deploying to production, changing DNS, or running a migration that can lose data. The person types real secrets into the host's settings or a local `.env` themselves; never ask for one in chat.

## Pick the route

| The request | Route |
|---|---|
| A new idea | Phases 1 to 8 |
| "Which stack?", "which MCPs?" or another single part | Do that part, then offer the next |
| **"Is it ready?", "is it safe to launch?"** | Go straight to `references/launch-gate.md`, section "Reviewing an existing app". Write a report, not a plan, and change none of their files |
| "Run it on my own computer first" | Phases 1 to 6. Leave out hosting, `preflight-deploy.mjs` and `write-version.mjs` until there is somewhere to deploy. Prove what can be proven locally, then report "ready to try on your computer, not ready to go live" with the lines still open |
| An existing codebase that needs work | Read it first and keep its stack. Start at phase 3 and plan only the gaps |

**If they say not to ask questions,** make the best assumption, list it, and finish the whole plan in one go. Mark each approval as "waiting for you" instead of stopping. This covers questions only: installing, spending and deploying still need a yes. When only a plan was asked for, make copying the scripts, hook and reviewer into the project a Foundation task instead of doing it now.

## Size the project

| Size | Looks like | What it gets |
|---|---|---|
| **Small** | Landing page, portfolio, brochure site, perhaps a contact form; no accounts | Static hosting, a one-page plan, and a short `LAUNCH.md` with the "Every project" checks. No database, Redis, queue or helper agents. A public form still gets a rate limit and a bot check |
| **Standard** | Accounts **or** a database, with normal traffic. With saved data but no accounts, mark the account lines of the gate "Not needed: no accounts" together. Serving several customer organisations is still Standard, with a test that proves they are kept apart | All phases, full launch gate |
| **Heavy** | Payments, health or financial data, or large traffic | Standard, plus a threat model, staged rollout, a restore drill and a second security audit |

Add a control because of a fact about the project, not because it is on a list. For a few hundred users and one builder, combine small pieces and keep the plan to about ten. If the person asks for something the project does not need ("I heard you need Redis"), leave it out, give the reason in one line, say what would make it worth adding, and offer to include it anyway. If they repeat the request after hearing that, include it. If they also said not to ask questions, leave it out and add one line on how to put it back.

## Phases

| # | Phase | Read | Result | Stop for a yes? |
|---|---|---|---|---|
| 1 | Idea | - | Brief and size | Only for answers |
| 2 | Stack | `references/stacks.md` | One pick per layer | **Yes** |
| 3 | Tools | `references/tools.md`, `references/ai-tools.md` | Skills and MCPs, installed or missing | Before installing |
| 4 | Architecture | `backend.md`, `database.md`, `frontend.md`, `secrets.md`, and `ai-features.md` if it uses AI | Diagram, tables, API list, access rules | - |
| 5 | Spec and tasks | `references/agents.md` | Specs, test-first tasks, who does what | **Yes: the whole plan** |
| 6 | Build | `references/build-loop.md`, then the guide for each layer; `migrations.md` for changes to a live database | Working, tested slices | **Yes: after each build phase** |
| 7 | Launch gate | `references/launch-gate.md` | Evidence for every check | **Yes: to go live** |
| 8 | Go live and after | `references/deployment.md`, and your host in `hosts.md` | Proven live, monitoring, backups, next steps | **Yes: for each release** |

Read a guide when its phase needs it. Planning a Standard project in one go needs most of them. A Small project needs only `stacks.md`, `tools.md` and the first table in `launch-gate.md`; open `ai-tools.md` only if something gets installed.

### 1. Idea
Use what they already told you. Ask only what would change the design, in one batch of at most five questions, each with the default you will assume:
- Who uses it, and what is the one thing they must be able to do?
- Does it store personal data, take payments, or serve several organisations?
- How many users at launch, and at the busiest moment?
- Which languages or tools do you already know?
- Monthly budget and deadline?

If they want to skip questions, or cannot answer, state your assumptions and carry on. Write down what version one will **not** include; that list protects the schedule.

### 2. Stack
Follow `references/stacks.md`. A stack they named wins unless it cannot do the job; then say exactly what breaks and offer the smallest change. Check its conflicts section, because pairs that are each fine alone can fail together.

### 3. Tools
Follow `references/tools.md`. Compare what each layer needs with the skills, MCPs, command-line tools and language extensions present in this session. Show one table marked installed, missing or optional, with the exact command or setting for each missing one you recommend. Say what to do without each missing one, so nothing blocks the plan.

### 4. Architecture
Write to the plan (or `docs/project/ARCHITECTURE.md` if it is long):
- A Mermaid diagram showing browser, edge, app, database, cache, queue and outside services, with the trust boundary marked.
- Who needs to sign in at all. Each group that does not (a customer who can use a signed link, say) is less to build and less to go wrong.
- Tables, each with its owner column and who may read and write rows.
- API list: method, path, who may call it, rate limit, cached or not, immediate or background.
- Where each secret lives, by name only.
- A decision log: choice, reason, what would change it.

### 5. Spec and tasks
Use **one** spec system. Two sets of specs drift apart and agents follow the wrong one.
- **A big feature** (new tables or permissions, several agents, or more than about a day of work): Spec Kit, if installed or they agree to install it; see `references/build-loop.md`. Otherwise an installed planning skill.
- **Anything smaller:** a short spec in the task itself: goal, contract, tests, what is out of scope. Full specs for small changes cost more time and tokens than the change.

At this point write the build order and the contract. Write each piece's detailed spec when that slice starts, because early slices change later ones.

Split the work into small vertical pieces ("a user can sign up and create a project"), not layers. Each names the check that must fail before it is built, its files and what it depends on. Say which pieces make the **first useful version**, to try with a few real people before building the rest. Name helper agents only if pieces will really run side by side; see `references/agents.md`.

Name the one or two joins most likely to fail (often login with the framework, or the app with the database's restricted role), and prove them as soon as staging exists, before building features. Write down a fallback in case they do not work.

**Write the whole database, not a description of it.** For Standard and Heavy, put every table, grant, policy, function and storage rule in `docs/project/sql/0001_init.sql`. Writing it out is how missing pieces show up. List the access tests by name in the plan.

**Walk each important flow through its bad cases,** against the SQL you wrote: a double click, a failure, "try again", a job that dies halfway, and a late result from an old run. Follow the status values step by step. A "Try again" button that the code refuses is a common plan bug.

**Check the plan against itself** before showing it. Every limit it promises has a table or service that counts it. Every service it uses is in the accounts and cost lists. Every function a policy calls is granted to the roles using that policy. Run the SQL if you can (`database.md`, "Prove it", shows a way without Docker); if not, say it has not been run.

Then show the plan: the stack table, the diagram, the phases, what will cost money, and what you need from them. Wait for a yes.

**Keep it readable.** The person has to read this to approve it. Open with the short version, then **what is waiting for their OK**: each choice, the default you assumed, and when it is needed. Describe version one as steps the user takes. Explain a technical term the first time, and leave names of skills, hooks and agent roles out of everything but the Tools section. Aim for under 800 words for Small. For Standard, aim for under 3,000 in the plan (not counting SQL and links) and move the routes and access details to `docs/project/ARCHITECTURE.md`. Everything the plan names must be there: if it mentions a script, copying it is a step. Copy the launch-gate tables that apply into `docs/project/LAUNCH.md` in the project and link to it, so the plan works without this skill. The task table still needs a task for each big check: rate limits, load test, security audit, restore and rollback. For Standard and Heavy, the audit is required, not optional.

### 6. Build
Build in this order, because each step removes risk from the next:
1. **Foundation:** repository, CI, environments, one trivial page deployed to staging, the risky joins proven there, and the guard rails from "Make the rules hold" in `references/agents.md`. These problems are cheapest to find on day one.
2. **Data and access:** schema, migrations, auth, row-level security, and tests proving one user cannot read another's rows.
3. **Backend and frontend:** can run in parallel once the API contract is fixed.
4. **Deployment:** production environment, monitoring, backups, rollback.

Build every piece with the loop in `references/build-loop.md`: agree, read the real code, failing check, build, tidy, scan, review, push. After each build phase, run its guide's exit checks, update the plan, report what works and what does not, and wait for a yes.

### 7. Launch gate
Follow `references/launch-gate.md`. Review the whole app together first, then record evidence for every line in `docs/project/LAUNCH.md`. Run `scripts/check-launch-gate.mjs` on it. After a big change, prove the affected lines again. Do not call a project ready while a required line is failed or not run; name the line instead. The person can accept a risk, and you record that they did.

### 8. Go live and after
This starts only when the person says "deploy" for this release. Follow "Going live" in `references/deployment.md`: preflight, rollback ready, deploy, prove it on the real site. Until then it is "uploaded, not verified". Then watch errors and latency for the first day, confirm that a backup restores, and move leftover work into a short "next" list.

## When things go wrong
- **A phase keeps failing:** after two failed attempts at the same problem, stop and find the root cause. After three review rounds on one slice, stop and ask the person.
- **Scope grows mid-build:** add it to "next", or re-plan openly with its cost.
