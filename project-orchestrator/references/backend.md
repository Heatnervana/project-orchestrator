# Backend guide

## Every request passes, in this order
1. **Edge limit** (Cloudflare or host) stops floods.
2. **Authenticate:** verify the provider's token on the server: signature, expiry and allowed origin. Never trust a user ID sent in the body.
3. **App rate limit** by user ID, or IP when signed out.
4. **Authorise:** may this user do this to this record?
5. **Validate** input against a schema and reject unknown fields.
6. **Work:** quick work now, slow work to the queue.
7. **Respond** without leaking stack traces or other users' data.

## Rate limiting
Set limits by what abuse would cost. Starting points to tune:

| Route | Start with |
|---|---|
| Sign-in, reset, codes | Mostly the auth provider's job; 5 per minute on any you own |
| Normal API | 60 per minute per user |
| Anything costing money (AI, email, SMS) | A small per-minute limit plus a daily cap per user |

For a public form with no accounts, combine a bot check, a loose limit per IP (people can share one) and a daily cap on emails sent.

Return 429 with `Retry-After`. Use a shared store such as Redis, or each server counts separately.

**Behind Cloudflare or any proxy, configure trusted proxies.** Otherwise the app sees the proxy's IP and all visitors share one limit. Trust only the proxy's published addresses, and block direct access to the origin; otherwise anyone can fake the header or go round the firewall.

**Laravel**
```php
// AppServiceProvider::boot()
RateLimiter::for('api', fn (Request $r) =>
    Limit::perMinute(60)->by($r->user()?->id ?: $r->ip()));
// Route::middleware(['throttle:api'])->group(...)
// Redis-backed: $middleware->throttleWithRedis() in bootstrap/app.php
```

**Clerk with Laravel:** `composer require clerkinc/backend-php`, pinned. In one middleware, call `AuthenticateRequest::authenticateRequest()` with the secret key and `authorizedParties`, check `isSignedIn()`, then set the user from the token's `sub`. For `$r->user()` to work, resolve that user before the throttle middleware runs.

**Server-rendered pages need one more step.** Clerk's session tokens last about a minute, so checking one on every page load makes returning visitors look signed out.
1. After sign-in, the page posts the token to one route.
2. Laravel verifies it, starts a new session (regenerate the ID) and stores the user's ID.
3. Later requests use the normal Laravel session.
4. Signing out ends both. Because ending a Clerk session does not end Laravel's, keep sessions short, and end them when a Clerk webhook says the user was removed.

**Transactions in middleware can save half-finished work.** Laravel turns exceptions into responses inside the middleware chain, so a plain `DB::transaction()` there sees no error and commits. After `$next($request)`, roll back if `$response->exception` is set or the status is 400 or higher. Test it: a request that fails after a write must leave no row.

If RLS depends on this transaction, set the user before Laravel loads records from the URL (route model binding), or RLS hides them. Queue jobs only after commit (`after_commit`), or a worker can start before the row exists.

## Caching with Redis
Cache reads that repeat and are slow or paid for. For each, write down key, lifetime and what clears it.
- **Put the user or organisation ID in the key** for private data. A shared key shows one person's data to another.
- Clear or update the entry in the same code path as the write.
- If Redis is down, read from the database. Decide separately whether limits fail open or closed; paid routes should fail closed.
- Do not cache permission checks for long.

## Background jobs
Queue anything over about a second, anything calling a slow outside service, and anything that must be retried: email, files, reports, AI calls, webhooks.
- **Make jobs safe to run twice.** Queues retry. Use a unique key so a retry cannot charge or email twice.
- Set timeout, retry count with backoff, and somewhere failed jobs are seen.
- Return 202 with a status the page can check. Decide what "try again" does from every failed state, who may do it, and what picks up a job that died halfway: a small timed job that marks it failed is often enough. Clear out old limit counters and unfinished uploads the same way.
- A job has no signed-in user. Pass the owner's ID and re-check access inside it.
- Verify webhook signatures against the raw body, reply quickly, then queue the work.

## Often missed
- **File uploads:** limit size and allowed types, check the content and not just the name, store under a random name outside the web root or in private storage, and serve through short-lived links. Never run or inline what a user uploaded.
- **Fetching a link a user gave you** (previews, webhooks, imports): allow only http and https, resolve the address and refuse private or internal ones, check again after each redirect, connect to the address you checked, and set a time and size limit. Otherwise a user can reach your internal services. If an outside service fetches the page for you, your network is safe, but the text is still untrusted.
- **Cross-site requests:** cookie logins need CSRF protection on every change (Laravel has it for web routes; do not switch it off). Allow only your own origins in CORS, never `*` with credentials.
- **Admin accounts:** require two-step login, keep them few, and check the role on the server.
- **Security log:** record sign-in failures, permission refusals, role changes, exports and deletions, with who and when. Alert on spikes. No tokens or private content.
- **Errors fail closed:** if the check for login, permission or payment breaks or times out, refuse.
- **AI features:** read `ai-features.md`.

## Secrets
Secrets live in the host's settings and a git-ignored `.env`. Commit `.env.example` with names only. Use different keys per environment. A key that ever reached git or a browser is compromised: rotate it, because deleting it is not enough. Setup per host and what to do after a leak: `secrets.md`.

## Exit checks
- Each item in "Often missed" is tested or does not apply.
- Tests for each endpoint: allowed, signed out (401), wrong user (403 or 404), bad input (422).
- A loop over the limit returns 429, and two different users do not share a limit.
- A request that fails after a write leaves nothing saved.
- A forced job failure retries once safely and shows up.
- Second read hits the cache; a write clears it.
