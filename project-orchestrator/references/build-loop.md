# Build loop

How every piece gets built after the plan is approved. Adapted from the BrewedOps Agentic Framework kit (MIT; see `licenses/`).

## Who does what

| Step | Done by | Not by |
|---|---|---|
| Stack, architecture, order of work | This skill, in `PLAN.md` | Spec Kit or `brewedops-app`, which would choose again |
| Spec for a **big** feature | Spec Kit, given this plan's stack, contract and rules | A second spec in the plan |
| Spec for a **small** piece | A few lines in the task | Spec Kit |
| Build, scan, review | The loop below | - |
| Going live | `deployment.md`, after the launch gate | Any agent by itself |

If two installed skills do the same step, use one and write down which.

## Size the piece
One piece is one thing a user can do, small enough to review in one sitting: roughly under 400 changed lines and 10 files. Split anything larger. Long sessions make agents careless, so start a fresh one when the work changes subject; `PLAN.md` carries the state.

## The loop
1. **Agree on the piece.** Goal, contract, how it will be proven, what is out of scope.
2. **Read the real code.** Before using a library, read its installed source or the docs for the installed version. `opensrc path <package>` fetches the source if installed. Do not guess at an API.
3. **Failing check first.** A test, or a browser check for layout. Run it and see it fail for the right reason. A test that has never failed proves little. If it depends on timing or on two things at once, run it at least 10 times; one pass can be luck.
4. **Build until it passes,** changing nothing outside the piece.
5. **Tidy** only the code you changed. One version of each thing, fewer lines, no nested ternaries or clever one-liners, clear names. Same behaviour, tests still pass.
6. **Commit, then scan the change:** `node <this skill's folder>/scripts/scan.mjs`. It runs `gitleaks` (secrets), `semgrep` (unsafe code) and `osv-scanner` (vulnerable packages) on what changed. INCOMPLETE means a scanner is missing or the work is not committed: say "not scanned", never "clean". Without them, run the dependency audit, and run `scan-client-secrets.mjs` on the build folder. In `.gitignore`, ignore `.greploop/*` and `.scanloop/*`, but keep `!.scanloop/allowlist.yml` and `!.scanloop/config.json`.
7. **Review by someone who did not write it,** at the depth in the next table. Fix, then have a **new** reviewer check, up to three rounds.
8. **Push, CI green.** That is "done". It is not "live".

Then update the plan and take the next piece.

## How deep to review

| Change | Review |
|---|---|
| Text or style only | Look at it in a browser |
| Small, nothing risky | One reviewer, one round; go again if it finds something serious |
| Normal | One reviewer, up to three rounds |
| **Risky:** sign-in, permissions, payments, migrations, secrets, deployment, personal data, or two people acting on the same thing at once (bookings, stock) | Three reviewers, one each for correctness, security and contracts, tests and rules. Every fix has a test that fails when the fix is removed |

Use the `reviewer` agent, with the matching sections of `file-rules.md`. Give it the spec, the diff in a file, and earlier findings to confirm. Do not give your opinion of the change. Stop at three rounds and ask the person.

For a **risky** change, also run it through `scripts/review.mjs`, following `review-runner.md`. Pass `--profile thorough` yourself: left alone, it judges risk by file name and can miss. It tracks each finding until it is fixed and will not pass a change whose tests or scan did not run.

**Check a serious finding before fixing it,** by reading the code or writing a failing test. Reject one only if the code it describes is not there, or a line you can quote contradicts it. "Unlikely" is not a reason: you wrote the code, so your doubt is the weakest evidence. **Report problems that were already there** to the person as separate work.

A blocking or major finding means Fail. Minor findings alone are a Pass: fix them or write them down. A fix made after the last round has not been reviewed: give it a test that failed before the fix, and tell the person it was not reviewed.

Report a review as what ran, what was found, and what was not covered. Never as "no bugs".

## Spec Kit for a big feature
Run in order, reading each result before the next (in Codex, with `$` instead of `/`): `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`.
- Run `/speckit-constitution` once per project and put the non-negotiables there: test first, owner checks and RLS, no secrets in the browser, review by someone else.
- Give `/speckit-plan` the stack and contract from `PLAN.md`. If its result disagrees, settle it and correct one of them.
- Take the tasks through the loop above in small groups. `/speckit-implement` runs through the task list, so ask it for one group at a time.
- Finish with `/speckit-converge`. It compares the code with the spec, plan and tasks, and adds anything still missing to `tasks.md`. Build those tasks and run it again until it reports `Converged`.

## Learn from each bug
After fixing a bug, ask what let it through. Make the smallest lasting change: a test first, then a check in CI, then a line in the project's `AGENTS.md`. Keep that file under a page; delete rules that no longer earn their place.
