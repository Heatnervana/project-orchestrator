<!-- Small projects: keep The short version, Waiting for your OK, What version 1 does, Build order, Finished means and What happens next, plus a line for anything left out and why.
     Standard and Heavy: move "Data and access", "API" and long risk tables to ARCHITECTURE.md, and put the complete SQL in sql/0001_init.sql.
     Delete empty sections and these comments. Mark anything nobody confirmed as [CONFIRM: ...]. -->
# <Project name>: plan

<What it is and who it is for, in two sentences. What has and has not been done yet.>

**Size:** Small / Standard / Heavy, because <fact>
**Now:** <phase> · **Next:** <one action> · **Updated:** <date>

## The short version
- **Built with:** <stack in one line, each piece explained in a few words>
- **How it works:** <the main idea>
- **The biggest risk:** <risk, and what stops it>
- **Cost:** <monthly, and what caps it>

### Waiting for your OK
| # | Decision | What this plan assumes | Needed before |
|---|---|---|---|

## What version 1 does
<Numbered steps, as the user sees them. Then what the owner can do.>

**Left out on purpose:** <list>

## How it fits together
<Diagram showing what the browser may reach and what only the server may reach. Then each important flow as numbered steps, including what happens on a double click, a failure, a retry and a late result.>

| Layer | Pick | Why | Backup |
|---|---|---|---|

### Data and access
<The main table's SQL here if they asked for it; everything in sql/0001_init.sql.>

| Table | Holds | Who reads | Who writes |
|---|---|---|---|

### API
| Method and path | Who | Limit | Cache | Now or queued |
|---|---|---|---|---|

### Secrets (names only)
| Name | Used by | Lives in |
|---|---|---|

## Security
| Risk | What stops it |
|---|---|

## When things go wrong
| What happens | What the person sees |
|---|---|

## Privacy
<What is stored and who it is sent to, ages, how to delete a record and a whole account, and what copies remain.>

## What it costs
| Item | Monthly |
|---|---|

<The sum behind any usage estimate, and what it leaves out. Date the prices.>

## Prove first
| Risky join | How to prove it | If it fails |
|---|---|---|

## Build order
| # | Piece | The check, which must fail before the piece is built | Needs | Main files | Status |
|---|---|---|---|---|---|

**First useful version:** pieces <0 to n>. Try it with <a few real people> before building the rest.
**Extra careful review:** pieces <n>, because they touch <sign-in, permissions, payments, deletion>.

### Access tests, kept forever
<Numbered. Another user, signed out, protected columns, server-only functions, two at once.>

## Tools
| For | Skill or MCP | Status | Without it |
|---|---|---|---|

## Going live
<Order: database, functions or API, website. The undo step for each, written before deploying. How to prove it on the real site. Backups, and what they do not include. Who gets alerts. Full checklist: LAUNCH.md.>

## Finished means
- <Things a person can check, with numbers.>

## Decisions
| Date | Choice | Reason | Would change if |
|---|---|---|---|

## What happens next
1. <What the person must answer or create first.>

## Sources checked
<Links and the date, for prices, limits and any vendor claim the design depends on.>
