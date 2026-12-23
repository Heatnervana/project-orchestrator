# Choosing a stack

Decide in this order: what the person already knows, what the product needs, the monthly cost, then popularity. A familiar stack that ships beats a better one they cannot debug.

## Starting points

| Project | Frontend | Backend | Database | Auth | Cache and jobs | Hosting |
|---|---|---|---|---|---|---|
| **Static site** | HTML, Tailwind, a little JS (Astro if many pages) | None, or one serverless function for a form | None | None | None | Cloudflare or Netlify |
| **PHP app** | Blade templates, Tailwind, JS, Vite | Laravel | Supabase Postgres | Clerk | Redis, Laravel queues | PHP host, Cloudflare in front |
| **TypeScript app** | Next.js, Tailwind | Next.js server routes | Supabase Postgres | Clerk or Supabase Auth | Hosted Redis, a job service | Vercel or Cloudflare |
| **Browser app on Supabase** | React with Vite, Tailwind | Edge Functions for anything costly or secret | Supabase Postgres, called from the browser | Clerk or Supabase Auth | Usually no Redis: a usage table for limits, a job table or Supabase queues | Any static host |
| **Python or AI-heavy app** | Next.js or server templates | FastAPI, or Django if it needs an admin area | Postgres | Clerk or Supabase Auth | Redis, Celery or similar | Railway or another container host |
| **Realtime or offline-first mobile** | Flutter or React Native | Firebase functions | Firestore | Firebase Auth | Firebase | Firebase |

Other kinds of project (adapted from the BrewedOps kit, see `licenses/`):

| For | Pick | Backup |
|---|---|---|
| Blog, docs or marketing site | Astro, Tailwind | Next.js static export |
| Internal tool | React with Vite, TypeScript, Supabase | Next.js |
| Phone app | Expo (React Native) | Flutter; Capacitor to wrap an existing web app |
| Desktop app | Tauri | Electron |
| Command-line tool | Node with TypeScript | Python, or Rust for one fast file |
| API only | Hono or Fastify | FastAPI |
| Browser extension | Vite with CRXJS | WXT |
| Live collaboration | Next.js with Supabase Realtime | Node with `ws` |
| Game | Vite with Phaser (2D) or Three.js (3D) | Plain canvas |
| Data analysis | Python with uv, Jupyter, Polars | - |

Pick a relational database (Postgres) unless there is a clear reason not to: most apps have users, things and relationships.

For plain HTML, CSS and JS with Laravel, serve pages from Laravel with Blade. One app on one domain avoids cross-origin problems and a second deployment. Split the frontend out only when a mobile app or another team needs the API.

## Folders and tests
Follow the framework's own layout. Copy the matching line into the project's `AGENTS.md`.

| Stack | Layout | Tests |
|---|---|---|
| Laravel | Thin controllers, rules in `app/Services`, access in `app/Policies`, validation in form requests, slow work in `app/Jobs` | `php artisan test` |
| Next.js or React | `src/features/<area>/`; data and API code in `lib/`, never in components; server-only code never imported by the browser | `npx vitest run` |
| Astro | `src/pages`, `src/layouts`, `src/components`, content in `src/content` | `npx astro check`, then build |
| Expo | Screens in `app/`, shared parts in `components/`, data in `lib/` | `npx jest` |
| Node API or tool | `src/routes/` or `src/commands/`, shared code in `src/lib/`, settings read in one file | `npx vitest run` |
| Python | `src/<package>/`, tests in `tests/` | `uv run pytest` |

## Auth provider

| Choose | When |
|---|---|
| **Clerk** | You want ready-made sign-in screens or organisations and roles |
| **Supabase Auth** | Already on Supabase and simple login is enough; one less service |
| **Firebase Auth** | Already on Firebase, or mobile-first |

**Check what the chosen plan includes before recommending it.** In December 2026, two-step login was not on Clerk's free plan, for example, and admin accounts need it. If the free plan lacks something required, state the cost or pick another provider.

Do not write your own password storage, reset or session system. Pick one provider; two create two user lists.

## Often forgotten
- **PHP hosting:** Laravel Cloud (least work), Forge with a VPS, or Railway. Compare current prices.
- **Email:** a sending service such as Resend or Postmark, plus SPF, DKIM and DMARC on the domain. Check existing DNS records first: some services add a strict DMARC rule during setup, which can make other providers reject the owner's normal email.
- **Contact form on a static site:** one serverless function that limits, checks for bots (Turnstile), validates and emails. Show success only if the email was accepted.
- **Deleting an account:** what is removed, from which services, and who can ask.
- **Who edits the content?** If a non-technical owner will change it often, plan a simple content editor. Otherwise keep content in one easy file.

## Conflicts to check

| Pair | Problem | Do this |
|---|---|---|
| Laravel + Cloudflare Workers | PHP is not among Workers' listed languages | Run Laravel on a PHP host; use Cloudflare for DNS, TLS, firewall and edge limits |
| Laravel + Supabase row-level security | An admin or owner database login skips the rules | See "Making RLS apply" in `database.md` |
| Clerk or Firebase + Supabase | User IDs are text, not UUIDs, so `auth.uid()` fails | Use a `text` column and `auth.jwt()->>'sub'` |
| Clerk + server-rendered pages (Blade) | Clerk's session tokens last about a minute, so a returning visitor looks signed out | Check the token once at sign-in, then start a normal server session; see `backend.md` |
| Your own Cloudflare proxy + a host already behind Cloudflare (such as Laravel Cloud) | Two proxy layers, more to break | Use the host's edge and firewall; keep your Cloudflare for DNS and Turnstile |
| Clerk + PHP | The SDK (`clerkinc/backend-php`) is described as beta | Pin the exact version; keep it behind one middleware |
| Rate limiting + any proxy | Every visitor can appear to share the proxy's IP | Configure trusted proxies; see `backend.md` |
| Serverless + Postgres | Many short connections exhaust the database | Use the connection pooler |
| Serverless + long work | Requests time out | Use a queue or job service |
| Laravel Horizon + Windows | Needs PHP extensions Windows lacks | Use `php artisan queue:work` locally; Horizon on the Linux server |
| Redis + Windows | No official native Windows server | Use WSL, Docker or a hosted development instance |

## Present it like this

| Layer | Pick | Why for this project | Backup | Rough monthly cost |
|---|---|---|---|---|

Use the newest supported major version of each framework, check its security releases before starting, and note when support ends. Look up current prices, or write "check pricing". Do not quote a price from memory. Finish with the one trade-off they are most likely to regret not hearing.
