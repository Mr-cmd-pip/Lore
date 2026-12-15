# Supabase setup (optional: guest mode needs none of this)

Lore needs a **dedicated** Supabase project. Never reuse a project that holds other apps' data.

## What the schema stores
Profiles, settings, connected-account metadata, dataset *metadata and derived stats*, import jobs, recaps (+ slides, preferences) and share links. **Raw personal records are never stored in the cloud**; they stay in the browser's IndexedDB.

Security properties (all covered by `supabase/tests/rls.test.ts`):
- RLS on every table; `anon` has no table access at all.
- OAuth tokens (`connected_accounts.*_enc`) and share-link password hashes cannot be selected by client roles (column-level grants). Only the server (service role) writes them.
- Public viewing goes through `get_shared_recap(slug, password)`, which returns only the owner-approved stats. Unknown/expired/revoked links all return `null`.
- `delete_my_cloud_data()` wipes the caller's cloud rows and resets them to private mode.

## Tests without Docker
`npm test` runs the real migrations on PGlite (Postgres in WASM) against a small Supabase shim (`supabase/tests/shim.sql`: `auth.uid()`, `anon`/`authenticated` roles). This is also what CI runs.

## Local stack (needs Docker running)
```bash
supabase start            # pulls images; first run is large
supabase db reset         # applies supabase/migrations/*
supabase status           # local URL + keys -> .env.local
```
The local stack has not been exercised in this repo yet (Docker was not running when the schema was written); the PGlite tests are the verified path.

## Production project (when approved)
1. Create a new project at supabase.com (free tier is enough to start).
2. `supabase link --project-ref <ref>` then `supabase db push`.
3. Dashboard → Authentication → URL configuration: Site URL = your deployed URL; add `<site>/auth/callback` to Redirect URLs.
4. Copy `Project URL`, `anon key` → `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Copy `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (server only, never `NEXT_PUBLIC_`).
5. Generate `TOKEN_ENCRYPTION_KEY` with `openssl rand -base64 32`.
