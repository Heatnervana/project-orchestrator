# Frontend guide

## Decide before building
- **Pages and states:** list each page with its loading, empty, error and signed-out states. Missing states are the most common frontend gap.
- **Design tokens:** colours, type scale, spacing and radius in the Tailwind theme, so agents working separately still match.
- **Contract:** build against the agreed API list. If the backend is not ready, use mock responses in that exact shape.

## Rules
- **Everything sent to the browser is public.** Secret keys never go in JS, HTML or a build variable. Prefixes such as `VITE_` and `NEXT_PUBLIC_` publish the value. Publishable keys (Clerk `pk_`, Supabase publishable) are made for the browser, and Supabase's is safe only with row-level security on.
- If a feature needs a secret key, the browser calls your backend and the backend calls the service.
- Hiding a button is not access control. The server checks every request.
- Insert user content as text, not HTML. If rich text is needed, sanitise it.
- Validate forms in the browser for speed and again on the server for safety.
- Handle 401 (send to sign-in), 403, 422 (show field errors) and 429 (say when to try again).
- Compile Tailwind in the build. Its browser CDN script is for prototypes.

## Exit checks
- Main journey works in a real browser at phone and desktop widths, with a clean console.
- Works by keyboard, labels are present, contrast passes.
- Lighthouse on the production build, with scores recorded.
- `node <this skill's folder>/scripts/scan-client-secrets.mjs <build folder>` reports nothing.
