# Database guide

**Contents:** Design · Row-level security (RLS) · When the browser calls Supabase directly · Connecting Clerk or Firebase to Supabase · Making RLS apply behind your own backend · SQLite · Prove it · Speed · Exit checks

## Design
- Every private table has an owner column (`user_id` or `org_id`), `NOT NULL` and indexed. Policies filter on it for every query.
- With Clerk or Firebase the ID is `text`. With Supabase Auth it is `uuid`.
- Put rules in the database where possible: foreign keys, unique and check constraints.
- Change schema only through migrations in git. Dashboard edits cannot be reviewed or repeated.
- For risky changes: add the new column, copy data, switch code, then remove the old one in a later release. Full steps: `migrations.md`.

## Row-level security (RLS)
Two locks protect a table. **Grants** decide whether a role may touch it at all; **RLS policies** decide which rows. Enable RLS on every table in an exposed schema when you create it. With no policy, nothing is readable, which is the safe default.

Never rely on Supabase's default grants. Newer projects may give the API no access to new `public` tables, and older ones give far too much. Always clear them and write your own, as below. If a grant is missing, calls from `supabase-js` fail with "permission denied".

```sql
alter table projects enable row level security;
revoke all on projects from anon, authenticated;  -- clears old wide grants
grant select, insert, update, delete on projects to authenticated;
grant select, insert, update, delete on projects to service_role;  -- only if server code uses the secret key
-- grant select to anon only for data that is truly public

create policy "owner reads" on projects for select to authenticated
  using (user_id = (select auth.jwt()->>'sub'));
create policy "owner adds" on projects for insert to authenticated
  with check (user_id = (select auth.jwt()->>'sub'));
create policy "owner edits" on projects for update to authenticated
  using (user_id = (select auth.jwt()->>'sub'))
  with check (user_id = (select auth.jwt()->>'sub'));
create policy "owner deletes" on projects for delete to authenticated
  using (user_id = (select auth.jwt()->>'sub'));
```
`with check` on update stops someone handing their row to another user.

**What skips RLS:** the Supabase secret key (or legacy `service_role`; Supabase plans to retire the legacy keys in early 2027, so start with publishable and secret keys), any role with `bypassrls` including `postgres`, normally a table's owner, `security definer` functions, and views unless created with `security_invoker = true`.

**Protect columns too.** RLS decides rows, not columns. If users must not set `status`, `role` or `credits`, grant only the columns they may write: `grant insert (user_id, title), update (title) on projects to authenticated;`

**Functions are open by default.** Postgres lets everyone run a new function. Revoke it, then grant it to the role that needs it: `revoke execute on function f(uuid) from public, anon, authenticated;`. A function used inside a policy still needs a grant for the users the policy covers, or their queries fail. To close functions created later too, run this as the role that creates them, without naming a schema: `alter default privileges revoke execute on functions from public;`

## When the browser calls Supabase directly
There is no server of yours in the way, so grants and RLS are the whole defence for these calls.
- **Your app's rate limits do not see these calls.** Send anything costly, abusable or secret (AI, email, payments, fetching links, admin actions) through a server or Edge Function that checks the user and limits them. Keep direct calls for plain reads and writes of the user's own rows. Limit rows per user in the database if storage abuse matters.
- **Edge Functions with Clerk or Firebase:** verify the provider's token inside the function (signature, expiry, allowed origin), and test it with a forged token. Do not assume the platform's own check (`verify_jwt`) covers another provider's tokens. If you turn it off, your check is the only lock, so every function needs that test.
- **Admins:** the token's `role` claim names the Postgres role and must stay `authenticated`. Keep app roles in a separate claim or an admin table that users cannot write.
- **Files:** use a private bucket with size and type limits, one folder per user, and policies on `storage.objects` that compare the first folder with the user's ID. Create the row first and let the database work out the path, so nobody can point a row at another person's file:
  ```sql
  storage_path text generated always as (user_id || '/' || id::text || '.pdf') stored
  ```
  Then accept an upload only if its path matches a waiting row the user owns. That also stops someone filling the storage. If you must store a path the user sent, refuse `..` in it, because server code that opens it skips RLS.
- **Links between a user's own tables:** use `unique (id, user_id)` on the parent and a foreign key on both columns, so a card cannot attach to someone else's document.
- **Blocking a user** must be checked in the policies too, not only in the function that calls the AI.

## Connecting Clerk or Firebase to Supabase
- Clerk: enable its Supabase integration and add Clerk under Supabase third-party auth. The older JWT-template method is deprecated.
- Both need a `role: authenticated` claim in the token, or users are treated as anonymous.

## Making RLS apply behind your own backend
A framework such as Laravel normally connects with an admin login, so policies silently do nothing. Choose one and record it:

**A. Call Supabase's API with the user's token.** Send the publishable key plus the user's token. RLS applies. You give up the framework's database layer. Good for thin backends.

**B. Connect as a restricted role** and keep the framework's database layer. The usual choice for Laravel or Django.
```sql
create role app_api login nobypassrls;  -- the person sets the password; it must own no tables
grant usage on schema public to app_api;
grant select, insert, update, delete on projects to app_api;  -- repeat per table, only what it needs
```
At the start of each request, open a transaction and say who the user is:
```sql
select set_config('app.user_id', :verified_user_id, true);  -- true: forgotten when the transaction ends
```
Policies then read that setting instead of `auth.jwt()`:
```sql
create policy "owner reads" on projects for select to app_api
  using (user_id = nullif(current_setting('app.user_id', true), ''));
```
- Any SQL you put in a plan includes the roles and grants. Without them every query fails with "permission denied".
- If the setting is missing, no rows come back. That is the safe direction.
- Because it ends with the transaction, a pooled connection cannot carry one user's identity to the next. See `backend.md` for rolling back failed requests.
- **Write policies for insert, update and delete too** before switching the app over. With only a read policy, every save is refused.
- For several organisations, use a membership table and check it in the policy through one small `security definer` function with a fixed `search_path`. A policy on the membership table that queries itself recurses and fails.
- When people need a fact but not the rows behind it (which times are taken, not who booked), expose one narrow function that returns only that fact. Include the organisation in foreign keys, `(org_id, staff_id)`, because foreign-key checks ignore RLS and could link to another organisation's row.
- If the browser never calls Supabase, turn its Data API off.
- Migrations use a separate admin login that the running app never has.
- Check the current pooler docs: transaction-mode pooling may not support the prepared statements frameworks use.

**C. Backend checks only.** Every query is scoped in code, and RLS stays on with no policies to block direct API access. Simplest, but one forgotten filter leaks data. Say plainly that RLS is not protecting backend queries.

For B, a job has no signed-in user: give it its own narrow role, or set the owner's ID.

## SQLite
A good choice for one server or your own computer. Move to Postgres when several servers must write.
- It has no logins and no RLS. Every check is in your server code (option C). Record that in the gate.
- Turn on `journal_mode=WAL` once, and `busy_timeout=5000` and `foreign_keys=ON` for each connection.
- Let a unique constraint settle races such as two people booking one time. Checking first and inserting after is not enough. Tell the visitor "saved" only after the commit succeeds.
- Do not copy the file while the app runs. Use `VACUUM INTO 'backup.db'`, then open the copy and count rows.
- Many hosts wipe the disk on each deploy. Use a persistent disk or a hosted database.

## Prove it
Test **through the same connection the app uses**. The Supabase SQL editor runs as `postgres`, so a test there proves nothing.
1. As user A, create a row.
2. As user B, try to read, edit, delete, and insert a row owned by A. All must fail or return nothing.
3. Signed out, repeat.

**No Postgres or Docker on this computer?** With a yes to install it, the npm package `@electric-sql/pglite` runs real Postgres inside Node. Create stand-ins first for the three Supabase roles, `auth.jwt()`, `storage.objects`, `storage.buckets` and `storage.foldername()`, then run the migration and the access tests. This catches most mistakes while planning. It does not replace a run on staging.

Keep these as automated tests in CI, against real Postgres. SQLite has no RLS, so tests there pass without proving anything. Plain Postgres has no `anon`, `authenticated` or `service_role` roles and no `auth.jwt()`: use Supabase's local stack in CI, or create stand-ins before the migrations. Also list tables with RLS off:
```sql
select schemaname, tablename from pg_tables
where schemaname = 'public' and not rowsecurity;
```

## Speed
Index foreign keys, owner columns and what you filter or sort by. Run `explain analyze` on main queries with realistic data. Paginate every list. Avoid one query per row.

## Exit checks
- Migrations run cleanly on an empty database.
- The two-user test passes in CI, and the query above returns no unexpected table.
- Main queries checked with realistic data.
- Backups are on, and one has been restored somewhere harmless.
