# Deployment guide

## Environments
Local, staging and production, each with its own database, keys and auth instance. Staging matches production's shape but never holds real customer data.

## CI/CD
Start from `assets/ci/`: `ci-php.yml`, `ci.yml` (Node) or `ci-python.yml`, copied to `.github/workflows/ci.yml`. They run real tests and have no "skip if missing". For Node, also copy `check-node-pin.mjs` (needs `semver`), use an exact version in `.nvmrc`, and use `relock.yml` if a lockfile made on Windows fails on Linux.

On every pull request, cheapest first: lint and types, tests (including the two-user access test), build, secret scan, dependency audit. Main deploys to staging automatically. Production needs a person's approval.

- Protect the main branch and require the checks. CI that can be ignored is decoration.
- Give the workflow read-only permissions by default, raise them per job, and pin third-party actions to a full commit.
- Prefer short-lived cloud logins (OIDC) to stored keys.
- Pull requests from forks must not see secrets. Avoid `pull_request_target`; if you must use it, never check out the pull request's code in it.
- **Packages:** commit the lockfile and install exactly from it (`npm ci`, `composer install`). Before adding a package, check that the name is right, that it is maintained, and that it is needed: agents sometimes suggest packages that do not exist, and attackers register those names.
- **Block production on the launch gate:** copy `scripts/check-launch-gate.mjs` into the project and run it in the production job, before deploying. See `agents.md`.
- Run migrations as their own step before the new code, and keep them compatible with the version still running. Read `migrations.md` before any change to a live database.

For Laravel, run `php artisan migrate --force` from the CI job, which holds the admin database login. Do not put it in the host's deploy step, or the running app holds that login too. Then deploy: install without dev packages, cache config and routes, and run `php artisan queue:restart` so workers load the new code. Set `APP_DEBUG=false`: debug pages reveal secrets.

Where each host keeps its settings, how it rolls back, and its usual trap: `hosts.md`.

## Cloudflare in front
If the host already runs behind Cloudflare (Laravel Cloud does), use its edge settings and skip the proxy, TLS and origin steps here.
- Proxy DNS, TLS mode Full (strict), always HTTPS.
- Managed firewall rules, plus a rate limit on sign-in and paid routes.
- Turnstile on public forms.
- Do not cache pages or API responses for signed-in users.
- Block direct access to the origin with a tunnel, or allow only Cloudflare addresses.

## Load test
Test **staging**, on systems they own, after checking the host's testing policy. Start from `assets/load-test.k6.js`.
- Set the target from the idea phase: expected busiest moment, then twice that.
- **Watch for false passes.** One test machine hits the rate limiter, and quick 429 replies look like great performance. Count 429s separately, and use many test users or a staging-only limit.
- Test reads, writes and the queue. Note what breaks first and at what load.
- Suggested pass mark: 95% of requests under 500 ms and under 1% errors at expected peak. Agree on it before the test.

## Going live
A push to a branch that deploys by itself **is** a deployment and needs the same yes. An earlier yes does not cover new changes.

**Set up once,** in the Foundation phase: copy `scripts/preflight-deploy.mjs` and `scripts/write-version.mjs` into the project. Run `write-version.mjs <build folder>` after each build (`public` for Laravel), so `/version.json` on the live site says which commit is running. Name the main workflow `CI`, or pass its name with `--require`.

1. **Preflight:** `node scripts/preflight-deploy.mjs --live https://<site>` (`--first-deploy` the first time). It fails if work is uncommitted, unpushed, not green in CI on this exact commit, or would undo something already live. It needs `gh` signed in.
2. **Say what ships.** Show the person its list of commits, including anything that is riding along. Wait for the yes.
   Then check what a script cannot:
   - The whole release was reviewed, not only the last piece.
   - The server path and build settings were read from the host, not from notes.
   - Nothing live today is missing from the new build.
   - Test switches, labels and sample data are off.
   - A new browser library was tried under the live security headers.
3. **Rollback ready first:** back up the database, and write the exact restore command before uploading.
4. **Order:** migration that only adds, then the API (accepting old and new shapes), then the pages. On your own server, upload new asset files before the page that loads them, and remove old ones last.
5. **Prove it:** `/version.json` shows the new commit, the logs are clean, and the changed feature works on the real site, including one case that should fail. A home page that loads proves nothing about the change.
6. **If it fails, roll back first** and investigate after.
7. **From the second deploy on, script it,** with a dry-run option and a live check at the end.

## Watch and recover
- Error tracking, uptime check, and alerts for error rate, slow responses, queue backlog and failed jobs. Do not log tokens or personal data.
- **Rollback:** write the exact command, practise on staging, record the time. Code rolls back easily; data does not, which is why migrations stay backward compatible. Restoring a database backup loses everything saved since it was made, so fix forward unless data is damaged, and say this in the plan.
- **Check what backups leave out.** Database backups, Supabase's included, do not contain uploaded files.
- Set spending alerts on every paid service.

## Exit checks
- A pull request with a failing test is blocked.
- Staging deploys from main with no manual steps.
- Rollback practised and timed.
- A test error reaches the person who should see it.
