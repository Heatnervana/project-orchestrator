<!-- Copy to the project root as AGENTS.md. Most AI tools read it by themselves; see ai-tools.md for the ones that need a setting. Unknown = TBD, never invented. Keep it under a page. -->
# <Project>

<What it is, for whom.> Plan and current phase: `docs/project/PLAN.md`. Read it first.

## Stack and layout
<stack> · <folder rules, from "Folders and tests" in the stack guide>

## Commands
Run: `<command>` · Test: `<command>` · Build: `<command>` · Lint: `<command>`

## Every small piece
1. Read the installed package's real source or docs before using it. Do not guess names.
2. Write a check that fails first, then build until it passes.
3. Tidy only the code you changed. Same behaviour.
4. Scan, then a review by an agent that did not write it.
5. Commit, push, CI green. That is done; it is not live.

## Never
- Put a secret in the browser, in git or in a log.
- Trust a user or record ID from the browser or an AI model without checking the owner.
- Weaken or delete a test to make it pass.
- Deploy without the person saying "deploy" for this change. A push to a branch that deploys by itself counts.

## Deploy
Target: <TBD> · Live: <TBD> · Deploy: `<TBD>` · Undo: `<TBD>`

## Learned from bugs
- <one line each; delete what no longer earns its place>
