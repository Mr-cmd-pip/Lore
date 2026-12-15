# Deploying Lore (Vercel + Supabase)

Nothing here has been run for you: no project, deployment or paid service was created. Guest mode needs **no** environment variables; every step below is only for accounts/integrations.

## 1. Build locally first
```bash
npm ci && npx tsc --noEmit && npm run lint && npm test && npm run build
```

## 2. Supabase (optional, for accounts, sync, sharing)
Follow `docs/SUPABASE.md`: create a **new, dedicated** project (never an existing one), push `supabase/migrations`, configure auth URLs. Then `docs/OAUTH.md` for Google/GitHub sign-in and the GitHub activity integration.

## 3. Environment variables (Vercel → Project → Settings → Environment Variables)
| Variable | Scope | Needed for |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | all | canonical URLs, sitemap, OAuth callbacks (no trailing slash) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | all | accounts, sync, `/r/[slug]` |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | account deletion, GitHub token storage |
| `TOKEN_ENCRYPTION_KEY` | **server only** | `openssl rand -base64 32` |
| `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET` | server only | GitHub activity integration |
Never prefix secrets with `NEXT_PUBLIC_`. The CSP's `connect-src` is derived from `NEXT_PUBLIC_SUPABASE_URL` at build time, so set it **before** building.

## 4. Deploy
`vercel` (preview) then `vercel --prod`, or connect a Git remote you create yourself. Set the same variables for Preview if you want accounts there (use a separate Supabase project and GitHub OAuth app per environment; OAuth Apps allow one callback URL).

## 5. After deploy: checklist
- `/` loads; `/privacy`, `/sitemap.xml`, `/robots.txt`, `/opengraph-image` respond.
- Response headers include CSP, HSTS, `X-Frame-Options: DENY` (`curl -I`).
- Guest import works with DevTools → Network showing no third-party requests.
- With Supabase configured: magic-link sign-in, delete-account, share link create/revoke.
- Add edge rate limiting (Vercel Firewall) for `/api/*` and `/r/*`: in-app limits are per-instance only.

## Known deployment limits
- CSP allows `'unsafe-inline'` scripts (Next bootstrap + theme script). Nonce-based CSP is a hardening follow-up.
- No error reporting or analytics are installed by design.
